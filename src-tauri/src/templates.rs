//! Les modèles de l'utilisateur, dans le dossier de l'application.
//!
//! Chaque modèle a son dossier : le document, ses images, ses sources et ses autres fichiers.

use std::{
    collections::BTreeSet,
    fs,
    path::{Path, PathBuf},
    time::SystemTime,
};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::{AppHandle, Manager, State};

use crate::{
    documents::{
        describe, read_document, to_text, write_atomically, write_bibliography, write_images,
        ChosenPaths, NewBibliography, NewImage, NewPart, OpenedDocument,
    },
    lang::tr,
    recent::milliseconds,
    recovery::folder_of,
};

const DOCUMENT: &str = "template.tex";
const ABOUT: &str = "about.json";
/// Un fichier plus gros ne contient pas de LaTeX à parcourir.
const LARGEST_LATEX: u64 = 10 << 20;

/// Ce que l'écran d'accueil montre sans ouvrir le modèle.
#[derive(Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct Details {
    /// Le document emploie d'autres fichiers : il faut lui choisir un dossier avant de l'ouvrir.
    needs_folder: bool,
    /// L'utilisateur fait confiance à l'auteur des commandes LaTeX.
    is_trusted: bool,
    /// Le début du document, tel que l'éditeur le dessine.
    preview: Value,
}

#[derive(Deserialize, Serialize)]
struct About {
    name: String,
    /// En millisecondes depuis 1970.
    created: u64,
    #[serde(flatten)]
    details: Details,
}

#[derive(Serialize)]
pub struct Shown {
    id: String,
    path: String,
    #[serde(flatten)]
    about: About,
}

fn root(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(folder.join("templates"))
}

fn read_about(folder: &Path) -> Result<About, String> {
    let contents = fs::read(folder.join(ABOUT)).map_err(describe)?;
    serde_json::from_slice(&contents).map_err(|_| "Ce modèle est abîmé.".into())
}

fn write_about(folder: &Path, about: &About) -> Result<(), String> {
    let contents = serde_json::to_vec(about).map_err(|error| error.to_string())?;
    write_atomically(&folder.join(ABOUT), &contents).map_err(describe)
}

/// Les modèles, du plus récent au plus ancien. Un modèle abîmé n'empêche pas de voir les autres.
#[tauri::command(async)]
pub fn list_templates(app: AppHandle) -> Result<Vec<Shown>, String> {
    Ok(list(&root(&app)?))
}

fn list(root: &Path) -> Vec<Shown> {
    let mut shown: Vec<_> = fs::read_dir(root)
        .into_iter()
        .flatten()
        .filter_map(|entry| {
            let id = entry.ok()?.file_name().into_string().ok()?;
            let folder = folder_of(root, &id).ok()?;
            Some(Shown {
                path: to_text(&folder.join(DOCUMENT)).ok()?,
                about: read_about(&folder).ok()?,
                id,
            })
        })
        .collect();
    shown.sort_by_key(|template| std::cmp::Reverse(template.about.created));
    shown
}

/// Le document à garder comme modèle, déjà écrit en LaTeX.
#[derive(Deserialize)]
pub struct NewTemplate {
    name: String,
    contents: String,
    parts: Vec<NewPart>,
    images: Vec<NewImage>,
    bibliography: Option<NewBibliography>,
    /// Le fichier du document, si d'autres fichiers de son dossier sont à emporter.
    origin: Option<PathBuf>,
    details: Details,
}

/// Crée le modèle, ou remplace celui qui porte déjà cet identifiant.
#[tauri::command(async)]
pub fn save_template(
    app: AppHandle,
    chosen: State<'_, ChosenPaths>,
    id: String,
    template: NewTemplate,
) -> Result<(), String> {
    if template
        .origin
        .as_ref()
        .is_some_and(|origin| !chosen.contains(origin))
    {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    save(&root(&app)?, &id, template)
}

fn save(root: &Path, id: &str, template: NewTemplate) -> Result<(), String> {
    let folder = folder_of(root, id)?;
    fs::create_dir_all(root).map_err(describe)?;
    // Tant que tout n'est pas écrit, l'ancien modèle reste en place.
    let draft = tempfile::Builder::new()
        .prefix(".new-")
        .tempdir_in(root)
        .map_err(describe)?;
    let new = draft.path().join("template");
    fs::create_dir(&new).map_err(describe)?;
    fill(&new, &template)?;
    let about = About {
        name: template.name,
        created: milliseconds(SystemTime::now()),
        details: template.details,
    };
    write_about(&new, &about)?;
    let old = draft.path().join("old");
    if folder.exists() {
        fs::rename(&folder, &old).map_err(describe)?;
    }
    fs::rename(&new, &folder).map_err(|error| {
        let _ = fs::rename(&old, &folder);
        describe(error)
    })
}

fn fill(folder: &Path, template: &NewTemplate) -> Result<(), String> {
    write_images(folder, &template.images)?;
    if let Some(bibliography) = &template.bibliography {
        write_bibliography(folder, bibliography)?;
    }
    let mut texts = vec![template.contents.clone()];
    for part in &template.parts {
        if !is_inside(Path::new(&part.path)) {
            return Err(outside(&part.path));
        }
        let path = folder.join(&part.path);
        fs::create_dir_all(path.parent().unwrap_or(folder)).map_err(describe)?;
        fs::write(&path, &part.contents).map_err(describe)?;
        texts.push(part.contents.clone());
    }
    if let Some(from) = template.origin.as_deref().and_then(Path::parent) {
        for name in cited_files(from, texts)? {
            copy_new(&from.join(&name), &folder.join(&name))?;
        }
    }
    fs::write(folder.join(DOCUMENT), &template.contents).map_err(describe)
}

fn copy_new(from: &Path, to: &Path) -> Result<(), String> {
    if to.exists() {
        return Ok(());
    }
    fs::create_dir_all(to.parent().unwrap_or(Path::new(""))).map_err(describe)?;
    fs::copy(from, to).map(drop).map_err(describe)
}

/// Vrai si ce chemin ne sort pas du dossier où il commence.
fn is_inside(path: &Path) -> bool {
    use std::path::Component::{CurDir, Normal};
    path.components()
        .all(|part| matches!(part, Normal(_) | CurDir))
}

fn outside(name: &str) -> String {
    tr(
        format!("Ce document utilise « {name} », qui n'est pas dans son dossier. Déplacez ce fichier à côté du document."),
        format!("This document uses “{name}”, which is not in its folder. Move that file next to the document."),
    )
}

/// Les fichiers du dossier que citent ces textes, et ceux que ces fichiers citent à leur tour.
/// Tout ce qui est entre accolades et porte le nom d'un fichier compte : LaTeX a trop de commandes
/// pour toutes les connaître, et un fichier en trop ne gêne pas.
fn cited_files(root: &Path, mut texts: Vec<String>) -> Result<BTreeSet<PathBuf>, String> {
    const ENDS: [&str; 12] = [
        "", ".tex", ".sty", ".cls", ".bst", ".bib", ".pdf", ".png", ".jpg", ".jpeg", ".eps", ".def",
    ];
    let mut found = BTreeSet::new();
    let mut folders = BTreeSet::from([String::new()]);
    while let Some(text) = texts.pop() {
        let names: BTreeSet<_> = names_in(&text).collect();
        folders.extend(
            names
                .iter()
                .filter(|name| name.ends_with('/'))
                .map(|name| name.to_string()),
        );
        for name in names {
            // Un chemin complet marche depuis n'importe quel dossier.
            if name.ends_with('/') || Path::new(name).is_absolute() {
                continue;
            }
            for folder in &folders {
                for end in ENDS {
                    let path = PathBuf::from(format!("{folder}{name}{end}"));
                    if path.is_absolute() || found.contains(&path) || !root.join(&path).is_file() {
                        continue;
                    }
                    if !is_inside(&path) {
                        return Err(outside(name));
                    }
                    texts.extend(read_latex(&root.join(&path)));
                    found.insert(path);
                }
            }
        }
    }
    Ok(found)
}

fn names_in(text: &str) -> impl Iterator<Item = &str> {
    // Ce qui suit une accolade ouvrante, jusqu'à la prochaine accolade.
    text.split('{')
        .skip(1)
        .filter_map(|rest| rest.split_once('}').map(|(inside, _)| inside))
        .flat_map(|inside| inside.split(','))
        .map(|name| name.trim().trim_matches('"'))
        .filter(|name| {
            !name.is_empty() && name.len() < 200 && !name.contains(['\\', '\n', '$', '%', '#'])
        })
}

fn read_latex(path: &Path) -> Option<String> {
    let is_latex = path.extension().is_some_and(|end| {
        ["tex", "sty", "cls", "def"]
            .iter()
            .any(|latex| end == *latex)
    });
    let is_small = fs::metadata(path).is_ok_and(|data| data.len() <= LARGEST_LATEX);
    (is_latex && is_small)
        .then(|| fs::read(path).ok())
        .flatten()
        .map(|contents| String::from_utf8_lossy(&contents).into_owned())
}

/// Lit un modèle, et permet de l'enregistrer.
#[tauri::command(async)]
pub fn open_template(
    app: AppHandle,
    chosen: State<'_, ChosenPaths>,
    id: String,
) -> Result<OpenedDocument, String> {
    read_document(folder_of(&root(&app)?, &id)?.join(DOCUMENT), &chosen)
}

/// Commence dans `path`, déjà choisi par l'utilisateur, un document avec tous les fichiers du modèle.
#[tauri::command(async)]
pub fn copy_template(
    app: AppHandle,
    chosen: State<'_, ChosenPaths>,
    id: String,
    path: PathBuf,
) -> Result<OpenedDocument, String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    copy(&folder_of(&root(&app)?, &id)?, &path)?;
    read_document(path, &chosen)
}

fn copy(template: &Path, path: &Path) -> Result<(), String> {
    let to = path.parent().unwrap_or(Path::new(""));
    let mut files = Vec::new();
    list_files(template, Path::new(""), &mut files).map_err(describe)?;
    files.retain(|name| name != Path::new(DOCUMENT) && name != Path::new(ABOUT));
    // Rien ne s'écrit si un seul fichier du dossier devait être remplacé.
    for name in &files {
        let target = to.join(name);
        if target == path
            || target.exists() && fs::read(&target).ok() != fs::read(template.join(name)).ok()
        {
            let name = name.to_string_lossy();
            return Err(tr(
                format!("« {name} » existe déjà dans ce dossier. Choisissez un dossier vide."),
                format!("“{name}” already exists in this folder. Choose an empty folder."),
            ));
        }
    }
    for name in &files {
        copy_new(&template.join(name), &to.join(name))?;
    }
    let contents = fs::read(template.join(DOCUMENT)).map_err(describe)?;
    write_atomically(path, &contents).map_err(describe)
}

fn list_files(root: &Path, inside: &Path, files: &mut Vec<PathBuf>) -> std::io::Result<()> {
    for entry in fs::read_dir(root.join(inside))? {
        let entry = entry?;
        let name = inside.join(entry.file_name());
        if entry.file_type()?.is_dir() {
            list_files(root, &name, files)?;
        } else {
            files.push(name);
        }
    }
    Ok(())
}

/// Le modèle a été modifié ou renommé.
#[tauri::command(async)]
pub fn update_template(
    app: AppHandle,
    id: String,
    name: Option<String>,
    details: Option<Details>,
) -> Result<(), String> {
    let folder = folder_of(&root(&app)?, &id)?;
    let mut about = read_about(&folder)?;
    about.name = name.unwrap_or(about.name);
    about.details = details.unwrap_or(about.details);
    write_about(&folder, &about)
}

#[tauri::command(async)]
pub fn delete_template(app: AppHandle, id: String) -> Result<(), String> {
    let folder = folder_of(&root(&app)?, &id)?;
    if folder.exists() {
        fs::remove_dir_all(&folder).map_err(describe)?;
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn template(contents: &str, origin: Option<PathBuf>) -> NewTemplate {
        serde_json::from_value(serde_json::json!({
            "name": "Rapport",
            "contents": contents,
            "parts": [{ "path": "chapitres/un.tex", "contents": "\\input{chapitres/deux}" }],
            "images": [{ "path": "images/otex-01.png", "data": "YQ==" }],
            "bibliography": null,
            "origin": origin,
            "details": { "needsFolder": true, "isTrusted": true, "preview": { "a": 1 } },
        }))
        .unwrap()
    }

    #[test]
    fn emporte_les_fichiers_du_document_et_rien_d_autre() {
        let (from, root) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        let write = |name: &str, contents: &str| {
            let path = from.path().join(name);
            fs::create_dir_all(path.parent().unwrap()).unwrap();
            fs::write(path, contents).unwrap();
        };
        write("maison.cls", "\\RequirePackage{couleurs}");
        write("couleurs.sty", "");
        write("chapitres/un.tex", "ancien");
        write("chapitres/deux.tex", "");
        write("photos/a b.jpg", "");
        write("prive.txt", "");
        let source = "\\documentclass[a4paper]{maison}\\graphicspath{{photos/}}\\includegraphics[width=2cm]{a b}";
        let origin = Some(from.path().join("rapport.tex"));
        save(root.path(), "01", template(source, origin)).unwrap();

        let mut files = Vec::new();
        list_files(&root.path().join("01"), Path::new(""), &mut files).unwrap();
        files.sort();
        let expected = [
            ABOUT,
            "chapitres/deux.tex",
            "chapitres/un.tex",
            "couleurs.sty",
            "images/otex-01.png",
            "maison.cls",
            "photos/a b.jpg",
            DOCUMENT,
        ];
        assert_eq!(files, expected.map(PathBuf::from));
        let part = fs::read_to_string(root.path().join("01/chapitres/un.tex")).unwrap();
        assert_eq!(part, "\\input{chapitres/deux}");
    }

    #[test]
    fn refuse_un_fichier_hors_du_dossier() {
        let parent = tempfile::tempdir().unwrap();
        let folder = parent.path().join("a");
        fs::create_dir(&folder).unwrap();
        fs::write(parent.path().join("logo.png"), "").unwrap();
        let cited = |text: &str| cited_files(&folder, vec![text.into()]);
        assert!(cited("\\includegraphics{../logo}").is_err());
        assert!(cited("\\includegraphics{../absent}").unwrap().is_empty());
        for path in ["../a", "/a", "b/../../a"] {
            assert!(!is_inside(Path::new(path)), "{path}");
        }
    }

    #[test]
    fn liste_remplace_et_copie_un_modele() {
        let (root, to) = (tempfile::tempdir().unwrap(), tempfile::tempdir().unwrap());
        save(root.path(), "01", template("un", None)).unwrap();
        save(root.path(), "01", template("deux", None)).unwrap();
        fs::create_dir(root.path().join("02")).unwrap();
        let shown = list(root.path());
        assert_eq!(shown.len(), 1);
        assert_eq!(
            (shown[0].id.as_str(), shown[0].about.name.as_str()),
            ("01", "Rapport")
        );
        assert_eq!(shown[0].about.details.preview["a"], 1);

        let template = root.path().join("01");
        let path = to.path().join("a.tex");
        copy(&template, &path).unwrap();
        assert_eq!(fs::read_to_string(&path).unwrap(), "deux");
        assert!(!to.path().join(ABOUT).exists());
        copy(&template, &to.path().join("b.tex")).unwrap();
        fs::write(to.path().join("chapitres/un.tex"), "à moi").unwrap();
        assert!(copy(&template, &to.path().join("c.tex")).is_err());
        assert!(!to.path().join("c.tex").exists());
    }
}
