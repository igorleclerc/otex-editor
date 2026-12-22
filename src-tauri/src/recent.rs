//! Les derniers documents ouverts, pour l'écran d'accueil.
//!
//! La liste ne contient que des fichiers que l'utilisateur a choisis lui-même : les rouvrir ne
//! demande donc pas de nouvelle autorisation.

use std::{
    fs,
    path::{Path, PathBuf},
    sync::Mutex,
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::documents::{read_document, write_atomically, ChosenPaths, OpenedDocument};

const FILE: &str = "recent.json";
const LONGEST: usize = 20;

/// Une seule lecture ou écriture de la liste à la fois.
#[derive(Default)]
pub struct Recent(Mutex<()>);

#[derive(Clone, Deserialize, Serialize)]
struct Entry {
    path: PathBuf,
    /// Le modèle du document.
    template: Option<String>,
    /// Dernière ouverture, en millisecondes depuis 1970.
    opened: u64,
}

#[derive(Serialize)]
pub struct Shown {
    path: String,
    name: String,
    /// Le dossier, avec « ~ » à la place du dossier personnel.
    folder: String,
    template: Option<String>,
    opened: u64,
    /// Dernière modification du fichier, ou `None` s'il n'est plus là.
    modified: Option<u64>,
}

fn milliseconds(time: SystemTime) -> u64 {
    time.duration_since(UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as u64)
}

/// Une liste absente ou abîmée est une liste vide : l'éditeur marche sans elle.
fn read(file: &Path) -> Vec<Entry> {
    fs::read(file)
        .ok()
        .and_then(|contents| serde_json::from_slice(&contents).ok())
        .unwrap_or_default()
}

fn write(file: &Path, entries: &[Entry]) -> Result<(), String> {
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder).map_err(|error| error.to_string())?;
    }
    let contents = serde_json::to_vec(entries).map_err(|error| error.to_string())?;
    write_atomically(file, &contents).map_err(|error| error.to_string())
}

/// Place le document en tête de la liste.
fn put_first(entries: &mut Vec<Entry>, entry: Entry) {
    entries.retain(|other| other.path != entry.path);
    entries.insert(0, entry);
    entries.truncate(LONGEST);
}

fn show(entry: Entry, home: Option<&Path>) -> Option<Shown> {
    let parent = entry.path.parent()?;
    let folder = match home.and_then(|home| parent.strip_prefix(home).ok()) {
        Some(inside) if inside.as_os_str().is_empty() => "~".into(),
        Some(inside) => Path::new("~").join(inside),
        None => parent.to_owned(),
    };
    Some(Shown {
        path: entry.path.to_str()?.to_owned(),
        name: entry.path.file_name()?.to_string_lossy().into_owned(),
        folder: folder.to_string_lossy().into_owned(),
        template: entry.template,
        opened: entry.opened,
        modified: fs::metadata(&entry.path)
            .and_then(|data| data.modified())
            .ok()
            .map(milliseconds),
    })
}

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(folder.join(FILE))
}

#[tauri::command]
pub async fn list_recent(app: AppHandle, turn: State<'_, Recent>) -> Result<Vec<Shown>, String> {
    let _turn = turn.0.lock().unwrap();
    let home = app.path().home_dir().ok();
    Ok(read(&file(&app)?)
        .into_iter()
        .filter_map(|entry| show(entry, home.as_deref()))
        .collect())
}

/// Note l'ouverture ou l'enregistrement d'un document choisi par l'utilisateur.
#[tauri::command]
pub async fn note_recent(
    app: AppHandle,
    turn: State<'_, Recent>,
    chosen: State<'_, ChosenPaths>,
    path: String,
    template: Option<String>,
) -> Result<(), String> {
    let path = PathBuf::from(path);
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    let _turn = turn.0.lock().unwrap();
    let file = file(&app)?;
    let mut entries = read(&file);
    let opened = milliseconds(SystemTime::now());
    put_first(
        &mut entries,
        Entry {
            path,
            template,
            opened,
        },
    );
    write(&file, &entries)
}

#[tauri::command]
pub async fn forget_recent(
    app: AppHandle,
    turn: State<'_, Recent>,
    path: String,
) -> Result<(), String> {
    let _turn = turn.0.lock().unwrap();
    let file = file(&app)?;
    let mut entries = read(&file);
    entries.retain(|entry| entry.path != Path::new(&path));
    write(&file, &entries)
}

/// Ouvre un document de la liste.
#[tauri::command]
pub async fn open_recent(
    app: AppHandle,
    turn: State<'_, Recent>,
    chosen: State<'_, ChosenPaths>,
    path: String,
) -> Result<OpenedDocument, String> {
    let path = PathBuf::from(path);
    let is_known = {
        let _turn = turn.0.lock().unwrap();
        read(&file(&app)?).iter().any(|entry| entry.path == path)
    };
    if !is_known {
        return Err("Ce document n'est plus dans la liste des documents récents.".into());
    }
    read_document(path, &chosen)
}

#[cfg(test)]
mod tests {
    use super::*;

    fn entry(path: &str) -> Entry {
        Entry {
            path: path.into(),
            template: None,
            opened: 1,
        }
    }

    #[test]
    fn garde_les_derniers_documents_sans_doublon() {
        let mut entries = Vec::new();
        for i in 0..30 {
            put_first(&mut entries, entry(&format!("/a/{}.otex", i % 25)));
        }
        assert_eq!(entries.len(), LONGEST);
        assert_eq!(entries[0].path, Path::new("/a/4.otex"));
        let same = entries.iter().filter(|e| e.path == entries[0].path);
        assert_eq!(same.count(), 1);
    }

    #[test]
    fn relit_la_liste_et_survit_a_un_fichier_abime() {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("nouveau").join(FILE);
        assert!(read(&file).is_empty());
        write(&file, &[entry("/a/é.otex")]).unwrap();
        assert_eq!(read(&file)[0].path, Path::new("/a/é.otex"));
        fs::write(&file, "abîmé").unwrap();
        assert!(read(&file).is_empty());
    }

    #[test]
    fn abrege_le_dossier_personnel_et_signale_un_fichier_absent() {
        let home = Path::new("/maison");
        let shown = show(entry("/maison/Documents/a.otex"), Some(home)).unwrap();
        assert_eq!((shown.name.as_str(), shown.modified), ("a.otex", None));
        assert_eq!(Path::new(&shown.folder), Path::new("~/Documents"));
        assert_eq!(
            show(entry("/maison/a.otex"), Some(home)).unwrap().folder,
            "~"
        );
        assert_eq!(show(entry("/b/a.otex"), Some(home)).unwrap().folder, "/b");
    }
}
