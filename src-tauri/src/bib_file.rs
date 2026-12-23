//! Lecture des fichiers `.bib`, qu'exportent Zotero et les autres gestionnaires de sources.

use std::fs;

use biblatex::{
    Bibliography, ChunksExt, Date, DateValue, Entry, EntryType, ParseError, ParseErrorKind,
    PermissiveType, Person,
};
use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;

use crate::bibliography::{Fields, Source, SourceType};

/// Demande un fichier `.bib` et renvoie ses sources, ou `None` si l'utilisateur annule.
#[tauri::command]
pub async fn import_sources(window: WebviewWindow) -> Result<Option<Vec<Source>>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title("Importer des sources")
        .add_filter("Bibliographie BibTeX", &["bib", "bibtex"])
        .blocking_pick_file();
    let Some(picked) = picked else {
        return Ok(None);
    };
    let path = picked.into_path().map_err(|error| error.to_string())?;
    let contents = fs::read(&path).map_err(|_| "Le fichier ne peut pas être lu.".to_string())?;
    read(&decode(contents)).map(Some)
}

/// Les anciens fichiers ne sont pas en UTF-8 mais en Latin-1, où chaque octet est un caractère.
pub fn decode(contents: Vec<u8>) -> String {
    let text = String::from_utf8(contents)
        .unwrap_or_else(|error| error.into_bytes().into_iter().map(char::from).collect());
    text.trim_start_matches('\u{feff}').to_string()
}

pub fn read(contents: &str) -> Result<Vec<Source>, String> {
    let bibliography = Bibliography::parse(contents).map_err(|error| describe(&error, contents))?;
    Ok(bibliography.iter().filter_map(to_source).collect())
}

fn describe(error: &ParseError, contents: &str) -> String {
    let line = contents
        .get(..error.span.start)
        .map_or(1, |before| before.lines().count().max(1));
    match &error.kind {
        ParseErrorKind::DuplicateKey(key) => {
            format!("La clé « {key} » apparaît deux fois dans ce fichier.")
        }
        ParseErrorKind::UnknownAbbreviation(name) => {
            format!("Ligne {line} : l'abréviation « {name} » n'est pas définie dans ce fichier.")
        }
        _ => format!("Ce fichier .bib contient une erreur près de la ligne {line}."),
    }
}

/// `None` pour ce qui n'est pas une source, comme un ensemble d'autres entrées.
fn to_source(entry: &Entry) -> Option<Source> {
    let field = |name: &str| {
        entry
            .get(name)
            .map(|chunks| clean(&chunks.format_verbatim()))
            .unwrap_or_default()
    };
    let first = |names: &[&str]| {
        names
            .iter()
            .map(|name| field(name))
            .find(|text| !text.is_empty())
            .unwrap_or_default()
    };
    let url = field("url");
    let kind = match entry.entry_type {
        EntryType::Set | EntryType::XData => return None,
        EntryType::Article | EntryType::SuppPeriodical => SourceType::Article,
        EntryType::InBook
        | EntryType::InCollection
        | EntryType::BookInBook
        | EntryType::SuppBook
        | EntryType::SuppCollection
        | EntryType::InReference => SourceType::Chapter,
        EntryType::InProceedings => SourceType::Conference,
        EntryType::Thesis | EntryType::MastersThesis | EntryType::PhdThesis => SourceType::Thesis,
        EntryType::Report | EntryType::TechReport | EntryType::Patent | EntryType::Unpublished => {
            SourceType::Report
        }
        EntryType::Online | EntryType::Software | EntryType::Dataset => SourceType::Web,
        EntryType::Misc if !url.is_empty() => SourceType::Web,
        _ => SourceType::Book,
    };
    let subtitle = field("subtitle");
    let title = field("title");
    let editors = entry
        .editors()
        .unwrap_or_default()
        .into_iter()
        .flat_map(|(names, _)| names)
        .collect::<Vec<_>>();
    let mut author = names(&entry.author().unwrap_or_default());
    // Un livre collectif n'a souvent que des directeurs.
    if author.is_empty() && kind != SourceType::Chapter {
        author = names(&editors);
    }
    let container = match kind {
        SourceType::Article => first(&["journaltitle", "journal"]),
        SourceType::Chapter | SourceType::Conference => first(&["booktitle", "maintitle"]),
        SourceType::Web => first(&["organization", "howpublished", "publisher"]),
        _ => String::new(),
    };
    Some(Source {
        key: entry.key.clone(),
        kind,
        fields: Fields {
            author,
            title: if subtitle.is_empty() {
                title
            } else {
                format!("{title}\u{a0}: {subtitle}")
            },
            date: date(entry.date()),
            publisher: match kind {
                SourceType::Thesis | SourceType::Report => {
                    first(&["institution", "school", "publisher", "organization"])
                }
                SourceType::Web => String::new(),
                _ => first(&["publisher", "organization"]),
            },
            place: first(&["location", "address"]),
            edition: field("edition"),
            container,
            editor: if kind == SourceType::Chapter {
                names(&editors)
            } else {
                String::new()
            },
            volume: field("volume"),
            number: first(&["number", "issue"]),
            pages: field("pages").replace("--", "-").replace('–', "-"),
            genre: genre(entry, &field("type")),
            url: if url.starts_with("http") {
                url
            } else {
                String::new()
            },
            accessed: date(entry.url_date()),
            doi: field("doi"),
            isbn: field("isbn"),
        },
    })
}

fn genre(entry: &Entry, kind: &str) -> String {
    let phd = "Thèse de doctorat";
    let master = "Mémoire de master";
    match (kind.to_lowercase().as_str(), &entry.entry_type) {
        ("phdthesis" | "phd thesis" | "doctoral dissertation" | "doctoral thesis", _) => phd,
        ("mathesis" | "mastersthesis" | "master's thesis", _) => master,
        ("", EntryType::PhdThesis) => phd,
        ("", EntryType::MastersThesis) => master,
        _ => kind,
    }
    .to_string()
}

fn clean(text: &str) -> String {
    text.split_whitespace().collect::<Vec<_>>().join(" ")
}

/// Une personne par ligne, « Nom, Prénom », comme dans la fiche d'une source.
fn names(persons: &[Person]) -> String {
    let lines = persons.iter().map(|person| {
        let family = clean(&format!("{} {}", person.prefix, person.name));
        let given = clean(&format!("{} {}", person.given_name, person.suffix));
        if given.is_empty() {
            family
        } else {
            format!("{family}, {given}")
        }
    });
    lines.collect::<Vec<_>>().join("\n")
}

/// Écrit la date comme « 2024-05-12 », ou moins précisément. Une période garde son début.
fn date<E>(date: Result<PermissiveType<Date>, E>) -> String {
    let Ok(PermissiveType::Typed(date)) = date else {
        return String::new();
    };
    let (DateValue::At(moment)
    | DateValue::After(moment)
    | DateValue::Before(moment)
    | DateValue::Between(moment, _)) = date.value;
    let mut text = format!("{:04}", moment.year);
    if let Some(month) = moment.month {
        text += &format!("-{:02}", month + 1);
        if let Some(day) = moment.day {
            text += &format!("-{:02}", day + 1);
        }
    }
    text
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_zotero_exports() {
        let sources = read(
            r#"
@article{dupontEcrire2020,
  title = {{\'E}crire {{LaTeX}} \& vivre},
  author = {Dupont, {\'E}lo{\"i}se and de Balzac, Honor{\'e} and {Minist{\`e}re de la Culture}},
  date = {2020-05-12},
  journaltitle = {Revue},
  volume = {12}, number = {3}, pages = {10--25},
  doi = {10.1/a_b}, urldate = {2026-12-22}, url = {https://a.fr/b_c},
}
@incollection{b, author={Zola, Émile}, title={Un chapitre}, booktitle={Un livre}, editor={Sand, George}, year=1880, address={Paris}, publisher={Seuil}}
@phdthesis{c, author={Zola, Émile}, title={Ma thèse}, school={Sorbonne}, year={1999}, month=mar}
@misc{d, title={Une page}, howpublished={Le Monde}, url={https://a.fr}}
@book{e, editor={Sand, George}, title={Collectif}, subtitle={Un essai}, edition={2}}
"#,
        )
        .unwrap();
        let [article, chapter, thesis, page, collective] = &sources[..] else {
            panic!("cinq sources attendues");
        };
        assert_eq!(article.key, "dupontEcrire2020");
        assert_eq!(article.kind, SourceType::Article);
        assert_eq!(
            article.fields.author,
            "Dupont, Éloïse\nde Balzac, Honoré\nMinistère de la Culture"
        );
        assert_eq!(article.fields.title, "Écrire LaTeX & vivre");
        assert_eq!(
            (article.fields.date.as_str(), article.fields.pages.as_str()),
            ("2020-05-12", "10-25")
        );
        assert_eq!(
            (article.fields.doi.as_str(), article.fields.url.as_str()),
            ("10.1/a_b", "https://a.fr/b_c")
        );
        assert_eq!(
            (
                chapter.fields.container.as_str(),
                chapter.fields.editor.as_str()
            ),
            ("Un livre", "Sand, George")
        );
        assert_eq!(
            (thesis.fields.date.as_str(), thesis.fields.genre.as_str()),
            ("1999-03", "Thèse de doctorat")
        );
        assert_eq!(
            (page.kind, page.fields.container.as_str()),
            (SourceType::Web, "Le Monde")
        );
        assert_eq!(collective.fields.author, "Sand, George");
        assert_eq!(collective.fields.title, "Collectif\u{a0}: Un essai");
    }

    #[test]
    fn explains_what_is_wrong() {
        assert_eq!(
            read("@book{a, title={A}}\n@book{a, title={B}}").unwrap_err(),
            "La clé « a » apparaît deux fois dans ce fichier."
        );
        assert_eq!(
            read("@book{a, title={A}}\n\n@book{b, title=}").unwrap_err(),
            "Ce fichier .bib contient une erreur près de la ligne 3."
        );
    }

    #[test]
    fn reads_old_encodings() {
        assert_eq!(decode(b"\xc9mile".to_vec()), "Émile");
        assert_eq!(decode("\u{feff}Émile".into()), "Émile");
    }
}
