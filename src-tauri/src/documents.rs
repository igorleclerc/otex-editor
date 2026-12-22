//! Lecture et écriture des documents `.otex`.
//!
//! L'interface ne peut lire ou écrire que les fichiers choisis par l'utilisateur dans une
//! fenêtre du système : leurs chemins sont retenus dans [`ChosenPaths`].

use std::{
    collections::HashSet,
    fs::{self, File},
    io::{self, ErrorKind, Write},
    path::{Path, PathBuf},
    sync::Mutex,
};

use serde::Serialize;
use tauri::{State, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

/// Un format de fichier, tel que le présentent les fenêtres du système.
pub struct Format {
    pub title: &'static str,
    pub name: &'static str,
    pub extension: &'static str,
}

const OTEX: Format = Format {
    title: "Enregistrer le document",
    name: "Document OTex",
    extension: "otex",
};

#[derive(Default)]
pub struct ChosenPaths(Mutex<HashSet<PathBuf>>);

impl ChosenPaths {
    fn allow(&self, path: &Path) {
        self.0.lock().unwrap().insert(path.to_owned());
    }

    pub fn contains(&self, path: &Path) -> bool {
        self.0.lock().unwrap().contains(path)
    }
}

#[derive(Serialize)]
pub struct OpenedDocument {
    path: String,
    contents: String,
}

/// Demande un fichier et renvoie son contenu, ou `None` si l'utilisateur annule.
#[tauri::command]
pub async fn open_document(
    window: WebviewWindow,
    chosen: State<'_, ChosenPaths>,
) -> Result<Option<OpenedDocument>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Ouvrir un document")
        .add_filter(OTEX.name, &[OTEX.extension])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    read_document(path, &chosen).map(Some)
}

/// Lit un document que l'utilisateur a choisi, et permet de l'enregistrer.
pub fn read_document(path: PathBuf, chosen: &ChosenPaths) -> Result<OpenedDocument, String> {
    let contents = fs::read_to_string(&path).map_err(describe)?;
    let text = to_text(&path)?;
    chosen.allow(&path);
    Ok(OpenedDocument {
        path: text,
        contents,
    })
}

/// Le document sur lequel l'utilisateur a double-cliqué, tant que l'interface ne l'a pas ouvert.
/// Windows et Linux le passent en argument au lancement ; macOS envoie un événement, même plus tard.
pub struct RequestedPath(Mutex<Option<PathBuf>>);

impl Default for RequestedPath {
    fn default() -> Self {
        let arguments = std::env::args_os().skip(1).map(PathBuf::from);
        Self(Mutex::new(find_document(arguments)))
    }
}

/// Retient le document demandé par le système et prévient l'interface.
#[cfg(target_os = "macos")]
pub fn request(app: &tauri::AppHandle, paths: impl Iterator<Item = PathBuf>) {
    use tauri::{Emitter, Manager};
    if let Some(path) = find_document(paths) {
        *app.state::<RequestedPath>().0.lock().unwrap() = Some(path);
        let _ = app.emit_to("main", "document-requested", ());
    }
}

/// Ouvre le document sur lequel l'utilisateur a double-cliqué, s'il y en a un.
#[tauri::command]
pub async fn open_requested_document(
    chosen: State<'_, ChosenPaths>,
    requested: State<'_, RequestedPath>,
) -> Result<Option<OpenedDocument>, String> {
    let Some(path) = requested.0.lock().unwrap().take() else {
        return Ok(None);
    };
    let path = std::path::absolute(path).map_err(describe)?;
    read_document(path, &chosen).map(Some)
}

fn find_document(mut paths: impl Iterator<Item = PathBuf>) -> Option<PathBuf> {
    paths.find(|path| {
        path.extension()
            .is_some_and(|extension| extension.eq_ignore_ascii_case(OTEX.extension))
    })
}

/// Enregistre dans `path`, ou demande où enregistrer si `path` est absent.
/// Renvoie le chemin du fichier écrit, ou `None` si l'utilisateur annule.
#[tauri::command]
pub async fn save_document(
    window: WebviewWindow,
    chosen: State<'_, ChosenPaths>,
    path: Option<String>,
    suggested_name: String,
    contents: String,
) -> Result<Option<String>, String> {
    let path = match path {
        Some(path) => {
            let path = PathBuf::from(path);
            if !chosen.contains(&path) {
                return Err("Ce fichier n'a pas été choisi dans l'application.".into());
            }
            path
        }
        None => match choose_destination(&window, &suggested_name, &OTEX)? {
            Some(path) => path,
            None => return Ok(None),
        },
    };
    let text = to_text(&path)?;
    write_atomically(&path, contents.as_bytes()).map_err(describe)?;
    chosen.allow(&path);
    Ok(Some(text))
}

pub fn choose_destination(
    window: &WebviewWindow,
    suggested_name: &str,
    format: &Format,
) -> Result<Option<PathBuf>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(window)
        .set_title(format.title)
        .set_file_name(suggested_name)
        .add_filter(format.name, &[format.extension])
        .blocking_save_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let picked = picked.into_path().map_err(|error| error.to_string())?;
    let path = with_extension(&picked, format.extension);

    // Le système n'a demandé confirmation que pour le nom saisi, sans l'extension ajoutée ici.
    if path != picked && path.exists() {
        let name = path.file_name().unwrap_or_default().to_string_lossy();
        let replace = window
            .dialog()
            .message(format!(
                "« {name} » existe déjà. Voulez-vous le remplacer ?"
            ))
            .title("Remplacer le fichier")
            .kind(MessageDialogKind::Warning)
            .parent(window)
            .buttons(MessageDialogButtons::OkCancelCustom(
                "Remplacer".into(),
                "Annuler".into(),
            ))
            .blocking_show();
        if !replace {
            return Ok(None);
        }
    }
    Ok(Some(path))
}

/// Ajoute l'extension si besoin, sans retirer un point du nom : « rapport v1.2 » reste entier.
fn with_extension(path: &Path, extension: &str) -> PathBuf {
    let already = path
        .extension()
        .is_some_and(|current| current.eq_ignore_ascii_case(extension));
    if already {
        return path.to_owned();
    }
    let mut name = path.as_os_str().to_owned();
    name.push(".");
    name.push(extension);
    name.into()
}

/// Écrit dans un fichier voisin puis le renomme : si l'écriture échoue, l'ancien document reste intact.
pub fn write_atomically(path: &Path, contents: &[u8]) -> io::Result<()> {
    // Un lien symbolique doit continuer à pointer vers le fichier enregistré.
    let target = fs::canonicalize(path).unwrap_or_else(|_| path.to_owned());
    let mut temporary = target.as_os_str().to_owned();
    temporary.push(".tmp");
    let temporary = PathBuf::from(temporary);

    let written = File::create(&temporary)
        .and_then(|mut file| {
            file.write_all(contents)?;
            file.sync_all()
        })
        .and_then(|()| fs::rename(&temporary, &target));
    if written.is_err() {
        let _ = fs::remove_file(&temporary);
    }
    written
}

fn to_text(path: &Path) -> Result<String, String> {
    path.to_str()
        .map(str::to_owned)
        .ok_or_else(|| "Le nom de ce fichier contient des caractères illisibles.".into())
}

pub fn describe(error: io::Error) -> String {
    match error.kind() {
        ErrorKind::NotFound => "Ce fichier ou son dossier n'existe plus.".into(),
        ErrorKind::PermissionDenied => {
            "L'accès à ce fichier est refusé. Choisissez un autre dossier.".into()
        }
        ErrorKind::StorageFull => "Le disque est plein.".into(),
        ErrorKind::InvalidData => "Ce fichier n'est pas un document OTex.".into(),
        _ => error.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ajoute_l_extension_sans_couper_le_nom() {
        assert_eq!(
            with_extension(Path::new("a/rapport v1.2"), "otex"),
            Path::new("a/rapport v1.2.otex")
        );
        assert_eq!(
            with_extension(Path::new("a/b.otex"), "otex"),
            Path::new("a/b.otex")
        );
        assert_eq!(
            with_extension(Path::new("a/B.OTEX"), "otex"),
            Path::new("a/B.OTEX")
        );
    }

    #[test]
    fn trouve_le_document_a_ouvrir_au_demarrage() {
        let find = |arguments: &[&str]| find_document(arguments.iter().map(PathBuf::from));
        assert_eq!(find(&["--option", "a/é b.OTEX"]), Some("a/é b.OTEX".into()));
        assert_eq!(find(&["a.txt"]), None);
        assert_eq!(find(&[]), None);
    }

    #[test]
    fn remplace_le_contenu_sans_laisser_de_fichier_temporaire() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("é.otex");
        write_atomically(&path, b"un").unwrap();
        write_atomically(&path, b"deux").unwrap();
        assert_eq!(fs::read(&path).unwrap(), b"deux");
        assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 1);
    }

    #[test]
    fn garde_l_ancien_document_si_l_ecriture_echoue() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("a.otex");
        fs::write(&path, b"ancien").unwrap();
        // Un dossier à la place du fichier temporaire empêche l'écriture.
        fs::create_dir(folder.path().join("a.otex.tmp")).unwrap();
        assert!(write_atomically(&path, b"nouveau").is_err());
        assert_eq!(fs::read(&path).unwrap(), b"ancien");
    }
}
