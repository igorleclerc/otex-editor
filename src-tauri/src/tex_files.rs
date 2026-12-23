//! Lecture des fichiers dont un document `.tex` a besoin : ses images et sa bibliographie.

use std::{
    fs,
    path::{Path, PathBuf},
};

use serde::Serialize;
use tauri::{ipc::Response, State};

use crate::lang::tr;
use crate::{bib_file, bibliography::Source, documents::ChosenPaths};

/// Une image plus lourde ralentirait l'éditeur.
const LARGEST_IMAGE: u64 = 40 << 20;
/// Un préambule est toujours court.
const LARGEST_LATEX: u64 = 1 << 20;
const LARGEST_PART: u64 = 10 << 20;

#[derive(Serialize)]
pub struct TexFiles {
    sources: Vec<Source>,
    /// Le contenu des fichiers que le préambule inclut, à la suite.
    included: String,
}

/// Lit les fichiers que cite `path`, un document déjà choisi par l'utilisateur.
#[tauri::command(async)]
pub fn read_tex_files(
    chosen: State<'_, ChosenPaths>,
    path: PathBuf,
    bibliographies: Vec<String>,
    included: Vec<String>,
) -> Result<TexFiles, String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    Ok(read(
        path.parent().unwrap_or(Path::new("")),
        bibliographies,
        &included,
    ))
}

/// Lit les chapitres que cite `path`, un document déjà choisi par l'utilisateur, et permet de les
/// enregistrer. `None` pour ceux qu'il ne faut pas modifier : absents, hors du dossier du document
/// ou pas en UTF-8.
#[tauri::command(async)]
pub fn read_tex_parts(
    chosen: State<'_, ChosenPaths>,
    path: PathBuf,
    names: Vec<String>,
) -> Result<Vec<Option<String>>, String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    let root = path.parent().unwrap_or(Path::new(""));
    let read = |name: &String| {
        let contents = read_part(root, name)?;
        chosen.allow(&root.join(name));
        Some(contents)
    };
    Ok(names.iter().map(read).collect())
}

fn read_part(root: &Path, name: &str) -> Option<String> {
    let path = fs::canonicalize(root.join(name)).ok()?;
    let is_ours = path.starts_with(fs::canonicalize(root).ok()?)
        && path.extension().is_some_and(|extension| extension == "tex")
        && fs::metadata(&path).is_ok_and(|data| data.len() <= LARGEST_PART);
    is_ours.then(|| fs::read_to_string(&path).ok()).flatten()
}

/// Lit une image que cite `path`, un document déjà choisi par l'utilisateur. Ses octets passent
/// tels quels : en texte, quelques photos retarderaient l'ouverture de plusieurs secondes.
/// `folders` sont les dossiers où le document dit de chercher ses images.
#[tauri::command(async)]
pub fn read_tex_image(
    chosen: State<'_, ChosenPaths>,
    path: PathBuf,
    name: String,
    folders: Vec<String>,
) -> Result<Response, String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    find_image(path.parent().unwrap_or(Path::new("")), &name, &folders)
        .and_then(|path| fs::read(path).ok())
        .map(Response::new)
        .ok_or_else(|| {
            tr(
                format!("L'image « {name} » est introuvable."),
                format!("The image “{name}” cannot be found."),
            )
        })
}

fn find_image(root: &Path, name: &str, folders: &[String]) -> Option<PathBuf> {
    std::iter::once("")
        .chain(folders.iter().map(String::as_str))
        .flat_map(|folder| {
            ["", ".pdf", ".png", ".jpg", ".jpeg"]
                .map(|end| root.join(folder).join(format!("{name}{end}")))
        })
        .find(|path| is_picture(path) && path.is_file())
        .filter(|path| fs::metadata(path).is_ok_and(|data| data.len() <= LARGEST_IMAGE))
}

/// Un fichier absent ou abîmé n'empêche pas d'ouvrir le document : ce qui le cite reste en LaTeX.
fn read(root: &Path, mut bibliographies: Vec<String>, included: &[String]) -> TexFiles {
    let included: String = included
        .iter()
        .filter(|name| is_latex(Path::new(name)))
        .filter_map(|name| {
            let path = root.join(name);
            let is_small = fs::metadata(&path).is_ok_and(|data| data.len() <= LARGEST_LATEX);
            let contents = is_small.then(|| fs::read(&path).ok()).flatten()?;
            Some(bib_file::decode(contents) + "\n")
        })
        .collect();
    // La bibliographie peut être déclarée dans l'un d'eux.
    for name in bibliographies_in(&included) {
        if !bibliographies.contains(&name) {
            bibliographies.push(name);
        }
    }
    let sources = bibliographies
        .iter()
        .filter_map(|name| {
            let mut path = root.join(name);
            if path.extension().is_none_or(|extension| extension != "bib") {
                path.as_mut_os_string().push(".bib");
            }
            Some(bib_file::read_leniently(&bib_file::decode(
                fs::read(path).ok()?,
            )))
        })
        .flatten()
        .collect();
    TexFiles { sources, included }
}

/// Les fichiers `.bib` que déclarent ces réglages.
fn bibliographies_in(latex: &str) -> Vec<String> {
    latex
        .lines()
        .filter_map(|line| {
            let (before, rest) = line.split_once("\\addbibresource")?;
            let name = rest.split_once('{')?.1.split_once('}')?.0;
            (!before.contains('%')).then(|| name.trim().to_string())
        })
        .collect()
}

/// Seulement du LaTeX, pour la même raison que les images.
fn is_latex(path: &Path) -> bool {
    path.extension().is_some_and(|extension| {
        ["tex", "sty", "cls"]
            .iter()
            .any(|known| extension == *known)
    })
}

/// Seulement des images : un document ne doit pas pouvoir faire lire autre chose.
fn is_picture(path: &Path) -> bool {
    path.extension().is_some_and(|extension| {
        ["pdf", "png", "jpg", "jpeg"]
            .iter()
            .any(|known| extension.eq_ignore_ascii_case(known))
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn trouve_les_images_et_les_sources_du_document() {
        let folder = tempfile::tempdir().unwrap();
        let root = folder.path();
        fs::create_dir(root.join("img")).unwrap();
        fs::write(root.join("img/a.png"), "a").unwrap();
        fs::write(root.join("b.jpg"), "b").unwrap();
        fs::write(root.join("secret.txt"), "secret").unwrap();
        fs::write(root.join("refs.bib"), "@book{x, title={T}, author={A B}}").unwrap();
        fs::write(root.join("autres.bib"), "@book{y, title={U}}").unwrap();
        let settings = "\\newcommand{\\atlas}{A}\n\\addbibresource{autres.bib}";
        fs::write(root.join("reglages.tex"), settings).unwrap();
        let names = ["a", "b.jpg", "img/a.png", "secret.txt", "absente"];
        let files = read(
            root,
            vec!["refs".into(), "absent.bib".into()],
            &["reglages.tex".into(), "secret.txt".into()],
        );
        let found = names.map(|name| find_image(root, name, &["img/".into()]).is_some());
        assert_eq!(found, [true, true, true, false, false]);
        fs::create_dir(root.join("these")).unwrap();
        fs::write(root.join("these/un.tex"), "Un").unwrap();
        fs::write(root.join("these/latin.tex"), b"\xe9").unwrap();
        let parts = [
            "un.tex",
            "latin.tex",
            "../reglages.tex",
            "../secret.txt",
            "deux.tex",
        ];
        let parts = parts.map(|name| read_part(&root.join("these"), name));
        assert_eq!(parts, [Some("Un".to_string()), None, None, None, None]);
        assert_eq!(files.sources.len(), 2);
        assert!(files.included.contains("\\atlas") && !files.included.contains("secret"));
    }
}
