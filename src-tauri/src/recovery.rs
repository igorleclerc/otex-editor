//! Les copies de secours des documents pas encore enregistrés, dans le dossier de l'application.
//!
//! Chaque document a son dossier. Il disparaît quand le document est enregistré ou abandonné : ceux
//! qui restent au démarrage viennent d'une application qui s'est arrêtée brutalement.

use std::{
    collections::HashMap,
    fs::{self, File},
    path::{Path, PathBuf},
    sync::Mutex,
    time::SystemTime,
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::{
    bibliography::Source,
    documents::{describe, to_text, write_atomically, write_images, ChosenPaths, NewImage},
    recent::milliseconds,
};

const DOCUMENT: &str = "document.tex";
const ABOUT: &str = "about.json";
const LOCK: &str = "lock";

/// Les dossiers qu'emploie cette application. Le verrou tombe avec elle, même si elle plante :
/// une autre fenêtre ne propose donc pas de reprendre un document encore ouvert ici.
#[derive(Default)]
pub struct Recoveries(Mutex<HashMap<String, File>>);

#[derive(Deserialize, Serialize)]
struct About {
    name: String,
    /// Le fichier du document, s'il en a déjà un.
    origin: Option<PathBuf>,
    /// Les sources, que le document ne contient pas. `None` si elles viennent d'un fichier de l'auteur.
    sources: Option<Vec<Source>>,
    /// En millisecondes depuis 1970.
    saved: u64,
}

#[derive(Serialize)]
pub struct Shown {
    id: String,
    name: String,
    saved: u64,
}

#[derive(Serialize)]
pub struct Recovered {
    /// Le fichier d'où se lisent les images : celui du document, ou la copie.
    path: String,
    has_file: bool,
    contents: String,
    sources: Option<Vec<Source>>,
}

fn root(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(folder.join("recovery"))
}

/// Le nom vient de l'interface : il ne doit pas désigner un autre dossier.
fn folder_of(root: &Path, id: &str) -> Result<PathBuf, String> {
    if id.is_empty()
        || !id
            .bytes()
            .all(|byte| byte.is_ascii_hexdigit() || byte == b'-')
    {
        return Err("Le nom de la copie de secours est incorrect.".into());
    }
    Ok(root.join(id))
}

impl Recoveries {
    /// Réserve le dossier. Renvoie `false` si une autre application l'emploie.
    fn take(&self, folder: &Path, id: &str) -> Result<bool, String> {
        let mut taken = self.0.lock().unwrap();
        if !taken.contains_key(id) {
            let lock = File::create(folder.join(LOCK)).map_err(describe)?;
            if lock.try_lock().is_err() {
                return Ok(false);
            }
            taken.insert(id.into(), lock);
        }
        Ok(true)
    }
}

fn about(folder: &Path) -> Option<About> {
    serde_json::from_slice(&fs::read(folder.join(ABOUT)).ok()?).ok()
}

/// Garde une copie du document. `images` ne contient que celles qui ne sont pas déjà dans la copie.
#[tauri::command(async)]
#[allow(clippy::too_many_arguments)]
pub fn keep_recovery(
    app: AppHandle,
    recoveries: State<'_, Recoveries>,
    id: String,
    name: String,
    origin: Option<PathBuf>,
    contents: String,
    images: Vec<NewImage>,
    sources: Option<Vec<Source>>,
) -> Result<(), String> {
    let folder = folder_of(&root(&app)?, &id)?;
    fs::create_dir_all(&folder).map_err(describe)?;
    if !recoveries.take(&folder, &id)? {
        return Err("Cette copie de secours est déjà utilisée.".into());
    }
    let about = About {
        name,
        origin,
        sources,
        saved: milliseconds(SystemTime::now()),
    };
    write_images(&folder, &images)?;
    write_atomically(&folder.join(DOCUMENT), contents.as_bytes()).map_err(describe)?;
    let about = serde_json::to_vec(&about).map_err(|error| error.to_string())?;
    write_atomically(&folder.join(ABOUT), &about).map_err(describe)
}

/// Les documents à reprendre, du plus récent au plus ancien.
#[tauri::command(async)]
pub fn list_recoveries(app: AppHandle, recoveries: State<'_, Recoveries>) -> Vec<Shown> {
    root(&app).map_or(Vec::new(), |root| list(&root, &recoveries))
}

fn list(root: &Path, recoveries: &Recoveries) -> Vec<Shown> {
    let taken = recoveries.0.lock().unwrap();
    let mut shown: Vec<_> = fs::read_dir(root)
        .into_iter()
        .flatten()
        .filter_map(|entry| {
            let id = entry.ok()?.file_name().into_string().ok()?;
            let folder = folder_of(root, &id).ok()?;
            let is_free = !taken.contains_key(&id)
                && File::open(folder.join(LOCK)).is_ok_and(|lock| lock.try_lock().is_ok());
            let about = is_free.then(|| about(&folder)).flatten()?;
            Some(Shown {
                id,
                name: about.name,
                saved: about.saved,
            })
        })
        .collect();
    shown.sort_by_key(|entry| std::cmp::Reverse(entry.saved));
    shown
}

/// Rouvre une copie, que l'application reprend à son compte.
#[tauri::command(async)]
pub fn open_recovery(
    app: AppHandle,
    recoveries: State<'_, Recoveries>,
    chosen: State<'_, ChosenPaths>,
    id: String,
) -> Result<Recovered, String> {
    let folder = folder_of(&root(&app)?, &id)?;
    let about = about(&folder).ok_or("Cette copie de secours est abîmée.")?;
    let contents = fs::read_to_string(folder.join(DOCUMENT)).map_err(describe)?;
    if !recoveries.take(&folder, &id)? {
        return Err("Ce document est ouvert dans une autre fenêtre.".into());
    }
    // Sans son fichier, le document redevient un document jamais enregistré.
    let origin = about.origin.filter(|origin| origin.is_file());
    if let Some(origin) = &origin {
        bring_images(&folder, origin.parent().unwrap_or(Path::new("")))?;
    }
    let has_file = origin.is_some();
    let path = origin.unwrap_or_else(|| folder.join(DOCUMENT));
    let text = to_text(&path)?;
    chosen.allow(&path);
    Ok(Recovered {
        path: text,
        has_file,
        contents,
        sources: about.sources,
    })
}

/// Le document cite ses nouvelles images d'après son propre dossier.
fn bring_images(from: &Path, to: &Path) -> Result<(), String> {
    for entry in fs::read_dir(from.join("images")).into_iter().flatten() {
        let name = entry.map_err(describe)?.file_name();
        let target = to.join("images").join(&name);
        if !target.exists() {
            fs::create_dir_all(to.join("images")).map_err(describe)?;
            fs::copy(from.join("images").join(&name), target).map_err(describe)?;
        }
    }
    Ok(())
}

/// Le document est enregistré, ou l'auteur n'en veut plus.
#[tauri::command(async)]
pub fn drop_recovery(
    app: AppHandle,
    recoveries: State<'_, Recoveries>,
    id: String,
) -> Result<(), String> {
    let folder = folder_of(&root(&app)?, &id)?;
    // Windows refuse de supprimer un fichier encore ouvert.
    recoveries.0.lock().unwrap().remove(&id);
    if folder.exists() {
        fs::remove_dir_all(&folder).map_err(describe)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuse_un_nom_qui_sort_du_dossier() {
        let root = Path::new("/r");
        assert_eq!(folder_of(root, "01-af").unwrap(), root.join("01-af"));
        for id in ["", "..", "a/b", "/etc", "x"] {
            assert!(folder_of(root, id).is_err(), "{id}");
        }
    }

    #[test]
    fn ne_propose_que_les_copies_d_une_application_arretee() {
        let root = tempfile::tempdir().unwrap();
        for (id, saved) in [("01", 1), ("02", 3), ("03", 2)] {
            let folder = root.path().join(id);
            fs::create_dir(&folder).unwrap();
            fs::write(folder.join(LOCK), "").unwrap();
            let about = About {
                name: id.into(),
                origin: None,
                sources: None,
                saved,
            };
            fs::write(folder.join(ABOUT), serde_json::to_vec(&about).unwrap()).unwrap();
        }
        fs::create_dir(root.path().join("04")).unwrap();
        let other = Recoveries::default();
        assert!(other.take(&root.path().join("03"), "03").unwrap());
        let mine = Recoveries::default();
        let ids = |shown: Vec<Shown>| shown.into_iter().map(|entry| entry.id).collect::<Vec<_>>();
        assert_eq!(ids(list(root.path(), &mine)), ["02", "01"]);
        assert!(!mine.take(&root.path().join("03"), "03").unwrap());
        drop(other);
        assert_eq!(ids(list(root.path(), &mine)), ["02", "03", "01"]);
    }

    #[test]
    fn rend_ses_images_au_document() {
        let (from, to) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        bring_images(from.path(), to.path()).unwrap();
        fs::create_dir(from.path().join("images")).unwrap();
        fs::write(from.path().join("images/otex-01.png"), "a").unwrap();
        bring_images(from.path(), to.path()).unwrap();
        assert_eq!(
            fs::read(to.path().join("images/otex-01.png")).unwrap(),
            b"a"
        );
    }
}
