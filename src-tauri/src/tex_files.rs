//! Lecture des fichiers dont un document `.tex` a besoin : ses images et sa bibliographie.

use std::{
    collections::HashMap,
    fs,
    path::{Path, PathBuf},
};

use base64::{prelude::BASE64_STANDARD, Engine};
use serde::Serialize;
use tauri::State;

use crate::{bib_file, bibliography::Source, documents::ChosenPaths};

/// Une image plus lourde ralentirait l'éditeur.
const LARGEST_IMAGE: u64 = 40 << 20;
/// Un préambule est toujours court.
const LARGEST_LATEX: u64 = 1 << 20;

#[derive(Serialize)]
pub struct TexFiles {
    /// Le contenu des images trouvées, en base64, d'après le nom qu'emploie le document.
    images: HashMap<String, String>,
    sources: Vec<Source>,
    /// Le contenu des fichiers que le préambule inclut, à la suite.
    included: String,
}

/// Lit les fichiers que cite `path`, un document déjà choisi par l'utilisateur.
/// `folders` sont les dossiers où le document dit de chercher ses images.
#[tauri::command(async)]
pub fn read_tex_files(
    chosen: State<'_, ChosenPaths>,
    path: PathBuf,
    images: Vec<String>,
    folders: Vec<String>,
    bibliographies: Vec<String>,
    included: Vec<String>,
) -> Result<TexFiles, String> {
    if !chosen.contains(&path) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    Ok(read(
        path.parent().unwrap_or(Path::new("")),
        images,
        &folders,
        bibliographies,
        &included,
    ))
}

/// Un fichier absent ou abîmé n'empêche pas d'ouvrir le document : ce qui le cite reste en LaTeX.
fn read(
    root: &Path,
    images: Vec<String>,
    folders: &[String],
    mut bibliographies: Vec<String>,
    included: &[String],
) -> TexFiles {
    let images = images
        .into_iter()
        .filter_map(|name| {
            let path = std::iter::once("")
                .chain(folders.iter().map(String::as_str))
                .flat_map(|folder| {
                    ["", ".png", ".jpg", ".jpeg"]
                        .map(|end| root.join(folder).join(format!("{name}{end}")))
                })
                .find(|path| is_picture(path) && path.is_file())?;
            let is_small = fs::metadata(&path).is_ok_and(|data| data.len() <= LARGEST_IMAGE);
            let contents = is_small.then(|| fs::read(&path).ok()).flatten()?;
            Some((name, BASE64_STANDARD.encode(contents)))
        })
        .collect();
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
    TexFiles {
        images,
        sources,
        included,
    }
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
        ["png", "jpg", "jpeg"]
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
            names.map(String::from).into(),
            &["img/".into()],
            vec!["refs".into(), "absent.bib".into()],
            &["reglages.tex".into(), "secret.txt".into()],
        );
        let mut found: Vec<_> = files.images.keys().map(String::as_str).collect();
        found.sort_unstable();
        assert_eq!(found, ["a", "b.jpg", "img/a.png"]);
        assert_eq!(files.sources.len(), 2);
        assert!(files.included.contains("\\atlas") && !files.included.contains("secret"));
    }
}
