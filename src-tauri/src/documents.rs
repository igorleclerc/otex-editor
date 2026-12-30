//! Lecture et écriture des documents `.tex`.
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

use base64::{prelude::BASE64_STANDARD, Engine};
use serde::{Deserialize, Serialize};
use tauri::{State, WebviewWindow};
use tauri_plugin_dialog::{DialogExt, MessageDialogButtons, MessageDialogKind};

use crate::lang::tr;
use crate::{bib_file, bibliography::Source};

/// Un format de fichier, tel que le présentent les fenêtres du système.
pub struct Format {
    /// En français, puis en anglais.
    pub title: (&'static str, &'static str),
    pub name: (&'static str, &'static str),
    pub extension: &'static str,
}

const TEX: Format = Format {
    title: ("Enregistrer le document", "Save document"),
    name: ("Document LaTeX", "LaTeX document"),
    extension: "tex",
};

/// Une image à écrire à côté d'un fichier `.tex`.
#[derive(Deserialize)]
pub struct NewImage {
    path: String,
    /// Contenu du fichier, en base64.
    data: String,
}

/// Un chapitre gardé dans son propre fichier.
#[derive(Deserialize)]
pub struct NewPart {
    /// À partir du dossier du document.
    pub path: String,
    pub contents: String,
}

/// Les sources du document, à écrire dans un fichier `.bib` à côté de lui.
#[derive(Deserialize)]
pub struct NewBibliography {
    name: String,
    sources: Vec<Source>,
}

#[derive(Default)]
pub struct ChosenPaths(Mutex<HashSet<PathBuf>>);

impl ChosenPaths {
    pub fn allow(&self, path: &Path) {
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
        .set_title(tr("Ouvrir un document", "Open a document"))
        .add_filter(tr("Documents LaTeX", "LaTeX documents"), &[TEX.extension])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    read_document(path, &chosen).map(Some)
}

/// Lit un document que l'utilisateur a choisi, et permet de l'enregistrer.
pub fn read_document(path: PathBuf, chosen: &ChosenPaths) -> Result<OpenedDocument, String> {
    let contents = fs::read_to_string(&path).map_err(|error| {
        if error.kind() == ErrorKind::InvalidData {
            "Ce fichier n'est pas en UTF-8. Convertissez-le, puis ouvrez-le de nouveau.".into()
        } else {
            describe(error)
        }
    })?;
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
    paths.find(|path| has_extension(path, TEX.extension))
}

fn has_extension(path: &Path, extension: &str) -> bool {
    path.extension()
        .is_some_and(|current| current.eq_ignore_ascii_case(extension))
}

/// Demande où enregistrer un document. Renvoie `None` si l'utilisateur annule.
#[tauri::command]
pub async fn choose_document_path(
    window: WebviewWindow,
    chosen: State<'_, ChosenPaths>,
    suggested_name: String,
) -> Result<Option<String>, String> {
    let Some(path) = choose_destination(&window, &suggested_name, &TEX)? else {
        return Ok(None);
    };
    let text = to_text(&path)?;
    chosen.allow(&path);
    Ok(Some(text))
}

/// Enregistre dans `path`, déjà choisi par l'utilisateur, avec les images et les sources du document.
/// `folder_of` est le fichier d'origine, si le document cite d'autres fichiers de son dossier.
#[tauri::command]
pub async fn save_document(
    chosen: State<'_, ChosenPaths>,
    path: PathBuf,
    contents: String,
    parts: Vec<NewPart>,
    images: Vec<NewImage>,
    bibliography: Option<NewBibliography>,
    folder_of: Option<PathBuf>,
) -> Result<(), String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    if folder_of.is_some_and(|origin| origin.parent() != path.parent()) {
        return Err("Ce fichier .tex utilise d'autres fichiers de son dossier : enregistrez-le dans le même dossier.".into());
    }
    let folder = path.parent().unwrap_or(Path::new(""));
    if let Some(bibliography) = bibliography {
        write_bibliography(folder, &bibliography)?;
    }
    write_images(folder, &images)?;
    write_parts(folder, &parts, &chosen)?;
    write_atomically(&path, contents.as_bytes()).map_err(describe)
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
        .set_title(tr(format.title.0, format.title.1))
        .set_file_name(suggested_name)
        .add_filter(tr(format.name.0, format.name.1), &[format.extension])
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
            .message(tr(
                format!("« {name} » existe déjà. Voulez-vous le remplacer ?"),
                format!("“{name}” already exists. Do you want to replace it?"),
            ))
            .title(tr("Remplacer le fichier", "Replace file"))
            .kind(MessageDialogKind::Warning)
            .parent(window)
            .buttons(MessageDialogButtons::OkCancelCustom(
                tr("Remplacer", "Replace").into(),
                tr("Annuler", "Cancel").into(),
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
    if has_extension(path, extension) {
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

/// Écrit les images avant le document qui les cite. Leur nom vient de leur contenu.
pub fn write_images(folder: &Path, images: &[NewImage]) -> Result<(), String> {
    for image in images {
        if !is_new_image(&image.path) {
            return Err("Le nom d'une image est incorrect.".into());
        }
        let path = folder.join(&image.path);
        if path.exists() {
            continue;
        }
        let contents = BASE64_STANDARD
            .decode(&image.data)
            .map_err(|_| "Une image du document est abîmée.")?;
        fs::create_dir_all(path.parent().expect("dossier des images")).map_err(describe)?;
        write_atomically(&path, &contents).map_err(describe)?;
    }
    Ok(())
}

/// Les chapitres avant le document qui les cite. Seuls ceux que l'application a lus peuvent changer.
fn write_parts(folder: &Path, parts: &[NewPart], chosen: &ChosenPaths) -> Result<(), String> {
    if parts
        .iter()
        .any(|part| !chosen.contains(&folder.join(&part.path)))
    {
        return Err("Un des fichiers du document n'a pas été ouvert dans l'application.".into());
    }
    for part in parts {
        write_atomically(&folder.join(&part.path), part.contents.as_bytes()).map_err(describe)?;
    }
    Ok(())
}

/// N'écrase jamais un fichier `.bib` qui ne vient pas d'OTex : il peut contenir bien plus que nos champs.
pub fn write_bibliography(folder: &Path, bibliography: &NewBibliography) -> Result<(), String> {
    let name = Path::new(&bibliography.name);
    if !has_extension(name, "bib") || name.file_name() != Some(name.as_os_str()) {
        return Err("Le nom du fichier de sources est incorrect.".into());
    }
    let path = folder.join(name);
    match fs::read(&path) {
        Ok(existing) => {
            let existing = bib_file::decode(existing);
            if bib_file::read(&existing).is_ok_and(|sources| sources == bibliography.sources) {
                return Ok(());
            }
            if !bib_file::is_ours(&existing) {
                let name = &bibliography.name;
                return Err(tr(
                    format!("« {name} » existe déjà dans ce dossier et ne vient pas d'OTex. Enregistrez le document sous un autre nom, ou déplacez ce fichier."),
                    format!("“{name}” already exists in this folder and was not made by OTex. Save the document under another name, or move that file."),
                ));
            }
        }
        Err(error) if error.kind() == ErrorKind::NotFound => {}
        Err(error) => return Err(describe(error)),
    }
    write_atomically(&path, bib_file::write(&bibliography.sources).as_bytes()).map_err(describe)
}

/// N'accepte que « images/otex-0123abcd.png » : une image ne doit pas pouvoir s'écrire ailleurs.
pub fn is_new_image(path: &str) -> bool {
    path.strip_prefix("images/otex-")
        .and_then(|rest| rest.split_once('.'))
        .is_some_and(|(name, extension)| {
            !name.is_empty()
                && name.bytes().all(|byte| byte.is_ascii_hexdigit())
                && matches!(extension, "png" | "jpg")
        })
}

pub fn to_text(path: &Path) -> Result<String, String> {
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
        ErrorKind::InvalidData => "Ce fichier n'est pas un document LaTeX.".into(),
        _ => error.to_string(),
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ajoute_l_extension_sans_couper_le_nom() {
        assert_eq!(
            with_extension(Path::new("a/rapport v1.2"), "tex"),
            Path::new("a/rapport v1.2.tex")
        );
        assert_eq!(
            with_extension(Path::new("a/b.tex"), "tex"),
            Path::new("a/b.tex")
        );
        assert_eq!(
            with_extension(Path::new("a/B.TEX"), "tex"),
            Path::new("a/B.TEX")
        );
    }

    #[test]
    fn n_ecrit_les_images_que_dans_leur_dossier() {
        assert!(is_new_image("images/otex-01ab.png"));
        for path in [
            "images/a.png",
            "images/otex-../a.png",
            "../images/otex-01.png",
            "images/otex-01.sh",
            "images/otex-.png",
        ] {
            assert!(!is_new_image(path), "{path}");
        }
        let folder = tempfile::tempdir().unwrap();
        let image = |path: &str| NewImage {
            path: path.into(),
            data: "YQ==".into(),
        };
        write_images(folder.path(), &[image("images/otex-01.png")]).unwrap();
        assert_eq!(
            fs::read(folder.path().join("images/otex-01.png")).unwrap(),
            b"a"
        );
        assert!(write_images(folder.path(), &[image("a.png")]).is_err());
    }

    #[test]
    fn n_ecrase_pas_les_sources_d_un_autre_logiciel() {
        let folder = tempfile::tempdir().unwrap();
        let bibliography = |name: &str, title: &str| NewBibliography {
            name: name.into(),
            sources: serde_json::from_value(
                serde_json::json!([{ "key": "a", "type": "book", "title": title }]),
            )
            .unwrap(),
        };
        let read = || fs::read_to_string(folder.path().join("a.bib")).unwrap();
        for title in ["Un", "Deux"] {
            write_bibliography(folder.path(), &bibliography("a.bib", title)).unwrap();
            assert!(read().contains(title));
        }
        fs::write(folder.path().join("a.bib"), "@book{b, title={Zotero}}").unwrap();
        assert!(write_bibliography(folder.path(), &bibliography("a.bib", "Un")).is_err());
        assert_eq!(read(), "@book{b, title={Zotero}}");
        for name in ["../a.bib", "a.tex", "b/a.bib"] {
            assert!(write_bibliography(folder.path(), &bibliography(name, "Un")).is_err());
        }
    }

    #[test]
    fn trouve_le_document_a_ouvrir_au_demarrage() {
        let find = |arguments: &[&str]| find_document(arguments.iter().map(PathBuf::from));
        assert_eq!(find(&["--option", "a/é b.TEX"]), Some("a/é b.TEX".into()));
        assert_eq!(find(&["a.txt", "b.tex"]), Some("b.tex".into()));
        assert_eq!(find(&["a.txt"]), None);
        assert_eq!(find(&[]), None);
    }

    #[test]
    fn remplace_le_contenu_sans_laisser_de_fichier_temporaire() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("é.tex");
        write_atomically(&path, b"un").unwrap();
        write_atomically(&path, b"deux").unwrap();
        assert_eq!(fs::read(&path).unwrap(), b"deux");
        assert_eq!(fs::read_dir(folder.path()).unwrap().count(), 1);
    }

    #[test]
    fn garde_l_ancien_document_si_l_ecriture_echoue() {
        let folder = tempfile::tempdir().unwrap();
        let path = folder.path().join("a.tex");
        fs::write(&path, b"ancien").unwrap();
        // Un dossier à la place du fichier temporaire empêche l'écriture.
        fs::create_dir(folder.path().join("a.tex.tmp")).unwrap();
        assert!(write_atomically(&path, b"nouveau").is_err());
        assert_eq!(fs::read(&path).unwrap(), b"ancien");
    }
}
