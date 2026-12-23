//! Lecture et écriture des fichiers `.bib`, qu'exportent Zotero et les autres gestionnaires de sources.

use std::fs;

use biblatex::{
    Bibliography, ChunksExt, Date, DateValue, Entry, EntryType, ParseError, ParseErrorKind,
    PermissiveType, Person, RawBibliography,
};
use tauri::WebviewWindow;
use tauri_plugin_dialog::DialogExt;

use crate::bibliography::{Fields, Source, SourceType};
use crate::lang::tr;

/// Demande un fichier `.bib` et renvoie ses sources, ou `None` si l'utilisateur annule.
#[tauri::command]
pub async fn import_sources(window: WebviewWindow) -> Result<Option<Vec<Source>>, String> {
    let picked = window
        .dialog()
        .file()
        .set_parent(&window)
        .set_title(tr("Importer des sources", "Import sources"))
        .add_filter(
            tr("Bibliographie BibTeX", "BibTeX bibliography"),
            &["bib", "bibtex"],
        )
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
    let mut sources: Vec<Source> = bibliography.iter().filter_map(to_source).collect();
    for exact in described(contents) {
        if let Some(source) = sources.iter_mut().find(|source| source.key == exact.key) {
            *source = exact;
        }
    }
    Ok(sources)
}

/// Comme `read`, mais une source mal écrite n'emporte pas les autres : LaTeX aussi les lirait.
pub fn read_leniently(contents: &str) -> Vec<Source> {
    if let Ok(sources) = read(contents) {
        return sources;
    }
    let entries = entries(contents);
    let strings: String = entries
        .iter()
        .filter(|entry| kind_of(entry) == "string" && Bibliography::parse(entry).is_ok())
        .map(|entry| format!("{entry}\n"))
        .collect();
    let mut sources: Vec<Source> = Vec::new();
    for entry in entries {
        if matches!(kind_of(entry).as_str(), "string" | "comment" | "preamble") {
            continue;
        }
        let entry = format!("{strings}{entry}");
        let found = read(&entry).unwrap_or_else(|_| read_field_by_field(&entry));
        for source in found {
            // Pour une clé en double, LaTeX garde la première.
            if sources.iter().all(|known| known.key != source.key) {
                sources.push(source);
            }
        }
    }
    sources
}

fn kind_of(entry: &str) -> String {
    entry[1..]
        .chars()
        .take_while(char::is_ascii_alphabetic)
        .collect::<String>()
        .to_lowercase()
}

/// Découpe le fichier à chaque « @type{ » qui commence une ligne.
fn entries(contents: &str) -> Vec<&str> {
    let mut starts: Vec<usize> = Vec::new();
    let mut position = 0;
    for line in contents.split_inclusive('\n') {
        let text = line.trim_start();
        let is_start = text.strip_prefix('@').is_some_and(|rest| {
            let after = rest.trim_start_matches(|c: char| c.is_ascii_alphabetic());
            after.len() < rest.len() && after.trim_start().starts_with(['{', '('])
        });
        if is_start {
            starts.push(position + line.len() - text.len());
        }
        position += line.len();
    }
    let ends = starts.iter().skip(1).copied().chain([contents.len()]);
    starts
        .iter()
        .zip(ends)
        .map(|(start, end)| contents[*start..end].trim_end())
        .collect()
}

/// Une source dont un champ est illisible, sans ce champ.
fn read_field_by_field(entry: &str) -> Vec<Source> {
    let Ok(raw) = RawBibliography::parse(entry) else {
        return Vec::new();
    };
    let mut kept = raw.clone();
    for entry in &mut kept.entries {
        let whole = entry.v.fields.clone();
        entry.v.fields.retain(|field| {
            let mut alone = raw.clone();
            alone.entries.truncate(1);
            alone.entries[0].v.fields = whole
                .iter()
                .filter(|other| other.key.span == field.key.span)
                .cloned()
                .collect();
            Bibliography::from_raw(alone).is_ok()
        });
    }
    Bibliography::from_raw(kept)
        .map(|bibliography| bibliography.iter().filter_map(to_source).collect())
        .unwrap_or_default()
}

/// En tête des fichiers écrits par OTex.
const HEADER: &str = "% Sources gérées par OTex Editor : modifiez-les dans l'application.\n";
/// Précède une source que ses champs BibTeX ne suffisent pas à décrire.
const EXACT: &str = "\n% otex:";

pub fn is_ours(contents: &str) -> bool {
    contents.starts_with(HEADER.trim_end())
}

/// Écrit un fichier que `read` relit à l'identique, et que comprennent les autres logiciels.
pub fn write(sources: &[Source]) -> String {
    let mut result = String::from(HEADER);
    for source in sources {
        let entry = to_entry(source);
        let is_kept = read(&entry).is_ok_and(|read| read.first() == Some(source));
        if !is_kept {
            // Un « @ » ferait croire au début d'une autre source.
            let json = serde_json::to_string(source)
                .unwrap_or_default()
                .replace('@', "\\u0040");
            result += &format!("{EXACT}{:016x} {json}", fingerprint(&entry));
        }
        result.push('\n');
        result += &entry;
    }
    result
}

/// Les sources décrites exactement, si personne n'a modifié leur entrée depuis.
fn described(contents: &str) -> Vec<Source> {
    contents
        .split_once(EXACT)
        .map(|(_, rest)| rest.split(EXACT))
        .into_iter()
        .flatten()
        .filter_map(|part| {
            let (line, rest) = part.split_once('\n')?;
            let (print, json) = line.split_once(' ')?;
            let entry = &rest[..rest.find("\n}\n")? + 3];
            (print == format!("{:016x}", fingerprint(entry)))
                .then(|| serde_json::from_str(json).ok())
                .flatten()
        })
        .collect()
}

fn fingerprint(text: &str) -> u64 {
    text.bytes().fold(0xcbf2_9ce4_8422_2325, |hash, byte| {
        (hash ^ u64::from(byte)).wrapping_mul(0x100_0000_01b3)
    })
}

fn to_entry(source: &Source) -> String {
    let fields = &source.fields;
    let (kind, container, publisher) = match source.kind {
        SourceType::Book => ("book", "", "publisher"),
        SourceType::Chapter => ("incollection", "booktitle", "publisher"),
        SourceType::Article => ("article", "journaltitle", "publisher"),
        SourceType::Conference => ("inproceedings", "booktitle", "publisher"),
        SourceType::Thesis => ("thesis", "", "institution"),
        SourceType::Report => ("report", "", "institution"),
        SourceType::Web => ("online", "organization", "publisher"),
    };
    let values = [
        ("author", persons(&fields.author)),
        ("title", escape(&fields.title)),
        ("date", escape(&fields.date)),
        (publisher, escape(&fields.publisher)),
        ("location", escape(&fields.place)),
        ("edition", escape(&fields.edition)),
        (container, escape(&fields.container)),
        ("editor", persons(&fields.editor)),
        ("volume", escape(&fields.volume)),
        ("number", escape(&fields.number)),
        ("pages", escape(&fields.pages).replace('-', "--")),
        ("type", escape(&fields.genre)),
        ("url", verbatim(&fields.url)),
        ("urldate", escape(&fields.accessed)),
        ("doi", verbatim(&fields.doi)),
        ("isbn", escape(&fields.isbn)),
    ];
    let mut entry = format!("@{kind}{{{},\n", source.key);
    for (name, value) in values {
        if !name.is_empty() && !value.is_empty() {
            entry += &format!("  {name} = {{{value}}},\n");
        }
    }
    entry + "}\n"
}

/// Des accolades qui ne se répondent pas rendraient tout le fichier illisible.
fn verbatim(text: &str) -> String {
    clean(&text.replace(['{', '}', '\\'], " "))
}

fn escape(text: &str) -> String {
    let mut result = String::new();
    for character in verbatim(text).chars() {
        if "&%#_$".contains(character) {
            result.push('\\');
        }
        result.push(character);
    }
    result
}

/// Un nom sans prénom est celui d'une organisation : les accolades le gardent entier.
fn persons(text: &str) -> String {
    let names = text
        .lines()
        .map(escape)
        .filter(|name| !name.is_empty())
        .map(|name| {
            if name.contains(',') {
                name
            } else {
                format!("{{{name}}}")
            }
        });
    names.collect::<Vec<_>>().join(" and ")
}

fn describe(error: &ParseError, contents: &str) -> String {
    let line = contents
        .get(..error.span.start)
        .map_or(1, |before| before.lines().count().max(1));
    match &error.kind {
        ParseErrorKind::DuplicateKey(key) => tr(
            format!("La clé « {key} » apparaît deux fois dans ce fichier."),
            format!("The key “{key}” appears twice in this file."),
        ),
        ParseErrorKind::UnknownAbbreviation(name) => tr(
            format!("Ligne {line} : l'abréviation « {name} » n'est pas définie dans ce fichier."),
            format!("Line {line}: the abbreviation “{name}” is not defined in this file."),
        ),
        _ => tr(
            format!("Ce fichier .bib contient une erreur près de la ligne {line}."),
            format!("This .bib file has an error near line {line}."),
        ),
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
    fn relit_ce_qu_il_ecrit() {
        let sources: Vec<Source> = serde_json::from_value(serde_json::json!([
            { "key": "a", "type": "article", "author": "Dupont, Éloïse\nMinistère de la Culture", "title": "Écrire & vivre à 50 %",
              "date": "2020-05-12", "container": "Revue_1", "volume": "12", "number": "3", "pages": "10-25", "doi": "10.1/a_b",
              "url": "https://a.fr/b_c?d=1&e=2#f", "accessed": "2026-12-22" },
            { "key": "b", "type": "chapter", "author": "Zola, Émile", "title": "Un", "container": "Livre", "editor": "Sand, George", "place": "Paris" },
            { "key": "c", "type": "thesis", "title": "Thèse", "publisher": "Sorbonne", "genre": "Thèse de doctorat", "date": "1999" },
            { "key": "d", "type": "web", "title": "Page", "container": "Le Monde", "url": "https://a.fr" },
            // Rien ici ne correspond à un champ BibTeX.
            { "key": "e", "type": "book", "author": "a@b.fr", "title": "Des { accolades \\ et % otex:", "date": "vers 1900", "url": "sans adresse" },
            { "key": "f", "type": "report", "title": "", "number": "R{1" },
        ]))
        .unwrap();
        let written = write(&sources);
        assert!(is_ours(&written));
        assert_eq!(read(&written).unwrap(), sources, "{written}");
        assert_eq!(written.matches(EXACT).count(), 2, "{written}");
        // Une source modifiée à la main l'emporte sur sa description.
        let changed = written
            .replace("vers 1900", "1900")
            .replace("title = {Des", "title = {Les");
        assert!(read(&changed).unwrap()[4].fields.title.starts_with("Les"));
    }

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

    #[test]
    fn une_source_mal_ecrite_n_emporte_pas_les_autres() {
        let contents = "@string{ed = {Dunod}}
@book{a, title={Un}, publisher=ed}
@book{b, title={Deux}, note={12 M$}, publisher=inconnu}
@book{a, title={Double}}
@book{c, title={Trois
@online{d, title={Quatre}, date={2026-01}}
";
        assert!(read(contents).is_err());
        let sources = read_leniently(contents);
        let keys: Vec<_> = sources.iter().map(|source| source.key.as_str()).collect();
        assert_eq!(keys, ["a", "b", "d"]);
        assert_eq!(sources[0].fields.publisher, "Dunod");
        assert_eq!(sources[1].fields.title, "Deux");
    }
}
