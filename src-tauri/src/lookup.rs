//! Recherche d'une source sur Internet, par son DOI ou son ISBN.
//!
//! Les DOI viennent de Crossref, puis de doi.org, qui connaît les autres agences. Les ISBN viennent
//! du catalogue de la BnF, puis d'Open Library. Seul le numéro cherché est envoyé.

use std::time::Duration;

use reqwest::{header::ACCEPT, Client, StatusCode, Url};
use roxmltree::{Document, Node};
use serde_json::Value;

use crate::bibliography::{Fields, Source, SourceType};
use crate::lang::tr;

const OFFLINE: &str =
    "La recherche n'a pas abouti. Vérifiez votre connexion à Internet, puis réessayez.";
const HALF_SEARCHED: &str =
    "La BnF ne connaît pas ce livre, et Open Library ne répond pas. Réessayez dans un moment.";
const BUSY: &str = "Le catalogue ne répond pas pour l'instant. Réessayez dans un moment.";

#[derive(Debug, PartialEq)]
enum Identifier {
    Doi(String),
    /// Toujours à treize chiffres.
    Isbn(String),
}

/// Renvoie la source sans clé de citation : l'éditeur la choisit d'après celles du document.
#[tauri::command]
pub async fn find_source(identifier: String) -> Result<Source, String> {
    let identifier = read_identifier(&identifier)?;
    let client = Client::builder()
        .user_agent("reference-lookup/1.0")
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|error| error.to_string())?;
    let (found, name) = match &identifier {
        Identifier::Doi(doi) => (find_doi(&client, doi).await?, "DOI"),
        Identifier::Isbn(isbn) => (find_isbn(&client, isbn).await?, "ISBN"),
    };
    found.ok_or_else(|| {
        tr(
            format!("Aucune source trouvée pour cet {name}. Vérifiez-le, ou remplissez la fiche à la main.")
                .replace("cet DOI", "ce DOI"),
            format!("No source found for this {name}. Check it, or fill in the form by hand."),
        )
    })
}

/// Accepte un numéro seul, précédé de « DOI » ou « ISBN », ou dans une adresse web.
fn read_identifier(text: &str) -> Result<Identifier, String> {
    let text = text.trim();
    if let Some(doi) = read_doi(text) {
        return Ok(Identifier::Doi(doi));
    }
    let compact: String = text
        .chars()
        .filter(char::is_ascii_alphanumeric)
        .map(|c| c.to_ascii_uppercase())
        .collect();
    let digits = match compact.strip_prefix("ISBN") {
        // « ISBN-13 » et « ISBN-10 » annoncent la longueur du numéro.
        Some(rest) => match (rest.len(), rest.get(..2)) {
            (15, Some("13")) | (12, Some("10")) => &rest[2..],
            _ => rest,
        },
        None => &compact,
    };
    let is_isbn = matches!(digits.len(), 10 | 13)
        && digits[..digits.len() - 1]
            .bytes()
            .all(|c| c.is_ascii_digit())
        && digits.ends_with(|c: char| c.is_ascii_digit() || c == 'X');
    if !is_isbn {
        return Err(
            "Écrivez un DOI, comme 10.1038/171737a0, ou un ISBN à 10 ou 13 chiffres.".into(),
        );
    }
    let isbn = if digits.len() == 10 {
        (isbn10_check(&digits[..9]) == digits[9..]).then(|| to_isbn13(&digits[..9]))
    } else {
        (isbn13_check(&digits[..12]) == digits[12..]).then(|| digits.to_string())
    };
    isbn.map(Identifier::Isbn)
        .ok_or_else(|| "Cet ISBN contient une erreur de frappe. Vérifiez ses chiffres.".into())
}

fn read_doi(text: &str) -> Option<String> {
    let start = text.find("10.")?;
    let mut doi = &text[start..];
    let (prefix, suffix) = doi[3..].split_once('/')?;
    let is_prefix = prefix.len() >= 4 && prefix.chars().all(|c| c.is_ascii_digit() || c == '.');
    if !is_prefix || suffix.is_empty() {
        return None;
    }
    if text.starts_with("http") {
        doi = doi.split(['?', '#']).next()?;
    }
    let doi = doi.split_whitespace().next()?;
    Some(doi.trim_end_matches(['.', ',', ';']).to_string())
}

fn isbn13_check(first: &str) -> String {
    let sum: u32 = (first.bytes().zip([1, 3].into_iter().cycle()))
        .map(|(digit, weight)| u32::from(digit - b'0') * weight)
        .sum();
    ((10 - sum % 10) % 10).to_string()
}

fn isbn10_check(first: &str) -> String {
    let sum: u32 = (first.bytes().zip((2..=10).rev()))
        .map(|(digit, weight)| u32::from(digit - b'0') * weight)
        .sum();
    match (11 - sum % 11) % 11 {
        10 => "X".into(),
        check => check.to_string(),
    }
}

fn to_isbn13(first: &str) -> String {
    let first = format!("978{first}");
    let check = isbn13_check(&first);
    first + &check
}

/// Les livres d'avant 2007 ne portent que dix chiffres, et la BnF les range ainsi.
fn to_isbn10(isbn: &str) -> Option<String> {
    let first = &isbn.strip_prefix("978")?[..9];
    Some(format!("{first}{}", isbn10_check(first)))
}

/// Lit une adresse, ou renvoie `None` si elle n'existe pas.
async fn get(client: &Client, url: Url, accept: &str) -> Result<Option<String>, String> {
    let send = || client.get(url.clone()).header(ACCEPT, accept).send();
    let mut response = send().await;
    // Open Library coupe parfois la connexion sans raison : un nouvel essai suffit.
    for _ in 0..2 {
        if response.as_ref().is_err_and(|error| !error.is_timeout()) {
            response = send().await;
        }
    }
    let response = response.map_err(|_| OFFLINE)?;
    match response.status() {
        StatusCode::NOT_FOUND => Ok(None),
        status if status.is_success() => {
            let body = response.bytes().await.map_err(|_| OFFLINE)?;
            Ok(Some(String::from_utf8_lossy(&body).into_owned()))
        }
        _ => Err(BUSY.into()),
    }
}

async fn find_doi(client: &Client, doi: &str) -> Result<Option<Source>, String> {
    let address = |base: &str| {
        let mut url = Url::parse(base).expect("adresse correcte");
        url.path_segments_mut()
            .expect("adresse avec un chemin")
            .push(doi);
        url
    };
    let crossref = address("https://api.crossref.org/works");
    let body = match get(client, crossref, "application/json").await {
        Ok(Some(body)) => Some(body),
        _ => {
            let accept = "application/vnd.citationstyles.csl+json";
            get(client, address("https://doi.org"), accept).await?
        }
    };
    let Some(body) = body else { return Ok(None) };
    // Quelques agences ne connaissent pas ce format et renvoient une page web.
    let Ok(record) = serde_json::from_str::<Value>(&body) else {
        return Ok(None);
    };
    Ok(from_csl(record.get("message").unwrap_or(&record)))
}

async fn find_isbn(client: &Client, isbn: &str) -> Result<Option<Source>, String> {
    let numbers = match to_isbn10(isbn) {
        Some(short) => format!("{isbn} {short}"),
        None => isbn.to_string(),
    };
    let query = format!("bib.isbn any \"{numbers}\"");
    let bnf = Url::parse_with_params(
        "https://catalogue.bnf.fr/api/SRU",
        [
            ("version", "1.2"),
            ("operation", "searchRetrieve"),
            ("query", &query),
            ("recordSchema", "unimarcxchange"),
            ("maximumRecords", "20"),
        ],
    )
    .expect("adresse correcte");
    let bnf = get(client, bnf, "application/xml").await;
    if let Ok(Some(source)) = bnf
        .as_ref()
        .map(|body| from_unimarc(body.as_deref()?, isbn))
    {
        return Ok(Some(source));
    }
    let key = format!("ISBN:{isbn}");
    let open_library = Url::parse_with_params(
        "https://openlibrary.org/api/books",
        [
            ("bibkeys", key.as_str()),
            ("format", "json"),
            ("jscmd", "data"),
        ],
    )
    .expect("adresse correcte");
    let body = match get(client, open_library, "application/json").await {
        Err(_) if bnf.is_ok() => return Err(HALF_SEARCHED.into()),
        body => body?,
    };
    let record = body.and_then(|body| serde_json::from_str::<Value>(&body).ok());
    match record.and_then(|record| from_open_library(record.get(&key)?, isbn)) {
        Some(source) => Ok(Some(source)),
        // Sans la réponse de la BnF, on ne peut pas dire que le livre est introuvable.
        None => bnf.map(|_| None),
    }
}

/// Lit la réponse de Crossref, ou le format CSL des autres agences, qui en est proche.
fn from_csl(record: &Value) -> Option<Source> {
    // Crossref donne des listes là où les autres donnent un texte. Pour un chapitre, la collection
    // vient avant le titre du livre.
    let text = |name: &str| match &record[name] {
        Value::Array(items) => items.last().map(value_text).unwrap_or_default(),
        value => value_text(value),
    };
    let title = with_subtitle(text("title"), text("subtitle"));
    if title.is_empty() {
        return None;
    }
    let container = text("container-title");
    let kind = match record["type"].as_str().unwrap_or_default() {
        "journal-article" | "article-journal" | "article-magazine" | "article-newspaper" => {
            SourceType::Article
        }
        "proceedings-article" | "paper-conference" => SourceType::Conference,
        "book-chapter" | "book-section" | "book-part" | "book-track" | "chapter"
        | "reference-entry" | "entry-encyclopedia" | "entry-dictionary" => SourceType::Chapter,
        "dissertation" | "thesis" => SourceType::Thesis,
        "report" | "report-component" | "report-series" => SourceType::Report,
        "book" | "monograph" | "edited-book" | "reference-book" | "proceedings" | "book-set"
        | "book-series" | "collection" => SourceType::Book,
        _ if !container.is_empty() => SourceType::Article,
        _ => SourceType::Web,
    };
    let doi = value_text(&record["DOI"]).to_lowercase();
    let editors = people(&record["editor"]);
    let mut author = people(&record["author"]);
    if author.is_empty() && kind != SourceType::Chapter {
        author.clone_from(&editors);
    }
    let publisher = text("publisher");
    let institution = value_text(&record["institution"][0]["name"]);
    let is_online = matches!(
        kind,
        SourceType::Web | SourceType::Thesis | SourceType::Report
    );
    Some(Source {
        key: String::new(),
        kind,
        fields: Fields {
            author,
            title,
            date: issued(&record["issued"], kind == SourceType::Web),
            container: match kind {
                SourceType::Web if institution.is_empty() => publisher.clone(),
                SourceType::Web => institution.clone(),
                SourceType::Article | SourceType::Chapter | SourceType::Conference => container,
                _ => String::new(),
            },
            publisher: match kind {
                // La revue suffit : aucun style ne nomme son éditeur.
                SourceType::Web | SourceType::Article => String::new(),
                SourceType::Thesis | SourceType::Report if !institution.is_empty() => institution,
                _ => publisher,
            },
            place: text("publisher-location"),
            edition: edition(&text("edition-number")),
            editor: if kind == SourceType::Chapter {
                editors
            } else {
                String::new()
            },
            volume: bare_number(&text("volume")),
            number: match kind {
                SourceType::Report => text("number"),
                _ => bare_number(&text("issue")),
            },
            pages: text("page").replace('–', "-"),
            url: if is_online && !doi.is_empty() {
                format!("https://doi.org/{doi}")
            } else {
                String::new()
            },
            isbn: if kind == SourceType::Book {
                value_text(&record["ISBN"][0])
            } else {
                String::new()
            },
            doi,
            ..Fields::default()
        },
    })
}

fn value_text(value: &Value) -> String {
    match value {
        Value::String(text) => clean(text),
        Value::Number(number) => number.to_string(),
        _ => String::new(),
    }
}

/// Retire la mise en forme que les revues glissent dans leurs titres, comme `<i>` ou `&amp;`.
fn clean(text: &str) -> String {
    let mut plain = String::new();
    let mut rest = text;
    while let Some(start) = rest.find('<') {
        let (before, tag) = rest.split_at(start);
        plain += before;
        let is_tag = tag[1..].starts_with(|c: char| c == '/' || c.is_ascii_alphabetic());
        rest = match tag.find('>') {
            Some(end) if is_tag => &tag[end + 1..],
            _ => {
                plain.push('<');
                &tag[1..]
            }
        };
    }
    plain += rest;
    let plain = plain
        .replace("&lt;", "<")
        .replace("&gt;", ">")
        .replace("&amp;", "&");
    // La BnF entoure les articles initiaux de caractères de contrôle, pour ses tris.
    plain
        .split(|c: char| c.is_whitespace() && c != '\u{a0}')
        .map(|word| word.replace(char::is_control, ""))
        .filter(|word| !word.is_empty())
        .collect::<Vec<_>>()
        .join(" ")
}

fn with_subtitle(title: String, subtitle: String) -> String {
    if subtitle.is_empty() || title.contains(&subtitle) {
        title
    } else {
        format!("{title}\u{a0}: {subtitle}")
    }
}

/// « Vol. 52 » devient « 52 » : les styles ajoutent leur propre abréviation.
fn bare_number(text: &str) -> String {
    let lower = text.to_lowercase();
    let prefixes = ["vol.", "volume ", "no.", "n°", "nº", "issue "];
    let prefix = prefixes.iter().find(|prefix| lower.starts_with(**prefix));
    let start = prefix.map_or(0, |prefix| prefix.len());
    text.get(start..).unwrap_or(text).trim().to_string()
}

/// « 2e édition revue » devient « 2 », que chaque style écrit à sa façon.
fn edition(text: &str) -> String {
    let digits: String = text.chars().take_while(char::is_ascii_digit).collect();
    if digits.is_empty() {
        text.to_string()
    } else {
        digits
    }
}

/// Une personne par ligne, « Nom, Prénom », comme dans la fiche d'une source.
fn people(list: &Value) -> String {
    let lines = list.as_array().into_iter().flatten().map(|person| {
        let part = |name: &str| value_text(&person[name]);
        let family = join(&[part("non-dropping-particle"), part("family")]);
        if family.is_empty() {
            return [part("name"), part("literal")].concat();
        }
        let given = join(&[part("given"), part("dropping-particle"), part("suffix")]);
        full_name(family, given)
    });
    lines
        .filter(|line| !line.is_empty())
        .collect::<Vec<_>>()
        .join("\n")
}

fn join(parts: &[String]) -> String {
    let filled: Vec<_> = parts
        .iter()
        .filter(|part| !part.is_empty())
        .cloned()
        .collect();
    filled.join(" ")
}

fn full_name(family: String, given: String) -> String {
    if given.is_empty() {
        family
    } else {
        format!("{family}, {given}")
    }
}

/// L'année, ou la date complète quand la source est une page web.
fn issued(issued: &Value, is_full: bool) -> String {
    let parts = issued["date-parts"][0].as_array();
    let parts: Vec<u64> = parts
        .into_iter()
        .flatten()
        .map_while(|part| part.as_u64().or_else(|| part.as_str()?.parse().ok()))
        .take(if is_full { 3 } else { 1 })
        .collect();
    let written = parts.iter().enumerate().map(|(i, part)| match i {
        0 => format!("{part:04}"),
        _ => format!("{part:02}"),
    });
    written.collect::<Vec<_>>().join("-")
}

/// Lit une réponse de la BnF, au format UNIMARC. Un ISBN sert parfois à plusieurs tirages : on garde
/// le plus récent.
fn from_unimarc(xml: &str, isbn: &str) -> Option<Source> {
    let document = Document::parse(xml).ok()?;
    let records = document.descendants().filter(|node| {
        node.children()
            .any(|child| child.has_tag_name_local("datafield"))
    });
    records
        .filter_map(|record| book(record, isbn))
        .max_by(|a, b| a.fields.date.cmp(&b.fields.date))
}

trait LocalName {
    fn has_tag_name_local(&self, name: &str) -> bool;
}

impl LocalName for Node<'_, '_> {
    fn has_tag_name_local(&self, name: &str) -> bool {
        self.tag_name().name() == name
    }
}

fn book(record: Node, isbn: &str) -> Option<Source> {
    let fields = |tags: &'static [&str]| {
        record.children().filter(move |field| {
            field
                .attribute("tag")
                .is_some_and(|tag| tags.contains(&tag))
        })
    };
    let first = |tags: &'static [&str], code: &str| {
        let mut values = fields(tags).filter_map(|field| subfield(field, code));
        values.next().unwrap_or_default()
    };
    let title = with_subtitle(first(&["200"], "a"), first(&["200"], "e"));
    if title.is_empty() {
        return None;
    }
    // Les personnes sont suivies de leur rôle : « 070 » pour un auteur, « 340 » et « 651 » pour qui
    // dirige l'ouvrage. Les préfaciers et les traducteurs n'ont pas leur place ici.
    let named = |roles: &[&str]| {
        let people = fields(&["700", "701", "702", "710", "711", "712"]).filter_map(|field| {
            if !roles.contains(&subfield(field, "4")?.as_str()) {
                return None;
            }
            let family = subfield(field, "a")?;
            let is_person = field.attribute("tag")?.starts_with("70");
            let given = subfield(field, "b").filter(|_| is_person);
            Some(full_name(family, given.unwrap_or_default()))
        });
        people.collect::<Vec<_>>().join("\n")
    };
    let author = Some(named(&["070"])).filter(|names| !names.is_empty());
    Some(Source {
        key: String::new(),
        kind: SourceType::Book,
        fields: Fields {
            author: author.unwrap_or_else(|| named(&["340", "651"])),
            title,
            date: year(&first(&["210", "214"], "d")),
            publisher: unbracketed(&first(&["210", "214"], "c")),
            place: unbracketed(&first(&["210", "214"], "a")),
            edition: edition(&unbracketed(&first(&["205"], "a"))),
            isbn: isbn.to_string(),
            ..Fields::default()
        },
    })
}

fn subfield(field: Node, code: &str) -> Option<String> {
    let mut children = field.children();
    let found = children.find(|child| child.attribute("code") == Some(code))?;
    Some(clean(found.text()?)).filter(|text| !text.is_empty())
}

/// Les catalogues mettent entre crochets ce qui n'est pas imprimé dans le livre.
fn unbracketed(text: &str) -> String {
    text.replace(['[', ']'], "").trim().to_string()
}

/// La première année d'une date comme « DL 2016 » ou « July 2009 ».
fn year(text: &str) -> String {
    let mut numbers = text.split(|c: char| !c.is_ascii_digit());
    let found = numbers.find(|number| number.len() == 4);
    found.unwrap_or_default().to_string()
}

fn from_open_library(record: &Value, isbn: &str) -> Option<Source> {
    let text = |name: &str| value_text(&record[name]);
    let first = |name: &str| unbracketed(&value_text(&record[name][0]["name"]));
    let title = with_subtitle(text("title"), text("subtitle"));
    if title.is_empty() {
        return None;
    }
    let authors = record["authors"].as_array().into_iter().flatten();
    let authors = authors.map(|author| inverted(&value_text(&author["name"])));
    Some(Source {
        key: String::new(),
        kind: SourceType::Book,
        fields: Fields {
            author: authors.collect::<Vec<_>>().join("\n"),
            title,
            date: year(&text("publish_date")),
            publisher: first("publishers"),
            place: first("publish_places"),
            isbn: isbn.to_string(),
            ..Fields::default()
        },
    })
}

/// « Ludwig van Beethoven » devient « van Beethoven, Ludwig ».
fn inverted(name: &str) -> String {
    let words: Vec<_> = name.split(' ').collect();
    if name.contains(',') || words.len() < 2 {
        return name.to_string();
    }
    let particle = words[1..]
        .iter()
        .position(|word| word.starts_with(char::is_lowercase));
    let (given, family) = words.split_at(particle.map_or(words.len() - 1, |index| index + 1));
    format!("{}, {}", family.join(" "), given.join(" "))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    fn doi(text: &str) -> Option<Identifier> {
        Some(Identifier::Doi(text.into()))
    }

    #[test]
    fn reads_what_people_paste() {
        for (text, expected) in [
            ("10.1038/171737a0", doi("10.1038/171737a0")),
            (
                "https://doi.org/10.1038/171737a0?a=b",
                doi("10.1038/171737a0"),
            ),
            ("DOI : 10.1109/CVPR.2016.90.", doi("10.1109/CVPR.2016.90")),
            (
                "ISBN 978-2-226-25701-7",
                Some(Identifier::Isbn("9782226257017".into())),
            ),
            (
                "ISBN-13: 978-2-226-25701-7",
                Some(Identifier::Isbn("9782226257017".into())),
            ),
            (
                "2-07-036002-4",
                Some(Identifier::Isbn("9782070360024".into())),
            ),
            ("978-2-226-25701-8", None),
            ("2070360025", None),
            ("é10.", None),
            ("", None),
        ] {
            assert_eq!(read_identifier(text).ok(), expected, "{text}");
        }
        assert_eq!(to_isbn10("9780804429573").unwrap(), "080442957X");
        assert_eq!(to_isbn10("9791032700000"), None);
    }

    #[test]
    fn reads_crossref_records() {
        let chapter = from_csl(&json!({
            "type": "book-chapter", "DOI": "10.1007/978-3-319-24277-4_9",
            "title": ["Data <i>Analysis</i> &amp; more"], "container-title": ["Use R!", "ggplot2"],
            "author": [{"given": "Hadley", "family": "Wickham"}, {"name": "CNRS"}],
            "publisher": "Springer", "publisher-location": "Cham", "page": "189-201",
            "issued": {"date-parts": [[2016, 6, 9]]}
        }))
        .unwrap();
        assert_eq!(chapter.kind, SourceType::Chapter);
        let fields = chapter.fields;
        assert_eq!(fields.title, "Data Analysis & more");
        assert_eq!(fields.author, "Wickham, Hadley\nCNRS");
        assert_eq!(
            (fields.container.as_str(), fields.date.as_str()),
            ("ggplot2", "2016")
        );

        let article = from_csl(&json!({
            "type": "journal-article", "title": ["Si 2 < 3"], "subtitle": [""], "volume": "Vol. 52",
            "issue": "3", "container-title": ["Revue"], "issued": {"date-parts": [[null]]}
        }))
        .unwrap()
        .fields;
        assert_eq!(article.title, "Si 2 < 3");
        assert_eq!((article.volume.as_str(), article.date.as_str()), ("52", ""));
    }

    #[test]
    fn reads_records_of_other_agencies() {
        let preprint = from_csl(&json!({
            "type": "article", "DOI": "10.48550/ARXIV.1706.03762", "publisher": "arXiv",
            "title": "Attention Is All You Need", "issued": {"date-parts": [[2017]]}
        }))
        .unwrap();
        assert_eq!(preprint.kind, SourceType::Web);
        assert_eq!(preprint.fields.container, "arXiv");
        assert_eq!(
            preprint.fields.url,
            "https://doi.org/10.48550/arxiv.1706.03762"
        );
    }

    #[test]
    fn reads_bnf_records() {
        let record = |date: &str| {
            format!(
                r#"<m:record xmlns:m="info:lc/xmlns/marcxchange-v2">
<m:datafield tag="200"><m:subfield code="a">{0}Les {1}mots</m:subfield><m:subfield code="e">un essai</m:subfield></m:datafield>
<m:datafield tag="205"><m:subfield code="a">2e édition revue</m:subfield></m:datafield>
<m:datafield tag="210"><m:subfield code="a">[Paris]</m:subfield><m:subfield code="c">Seuil</m:subfield><m:subfield code="d">{date}</m:subfield></m:datafield>
<m:datafield tag="700"><m:subfield code="a">Zola</m:subfield><m:subfield code="b">Émile</m:subfield><m:subfield code="4">070</m:subfield></m:datafield>
<m:datafield tag="702"><m:subfield code="a">Becker</m:subfield><m:subfield code="b">Colette</m:subfield><m:subfield code="4">340</m:subfield></m:datafield>
</m:record>"#,
                '\u{98}', '\u{9c}'
            )
        };
        let xml = format!("<r>{}{}</r>", record("DL 2016"), record("1983"));
        let book = from_unimarc(&xml, "9782020000000").unwrap().fields;
        assert_eq!(book.title, "Les mots\u{a0}: un essai");
        assert_eq!(book.author, "Zola, Émile");
        assert_eq!(
            [book.date, book.place, book.publisher, book.edition],
            ["2016", "Paris", "Seuil", "2"]
        );
        assert!(from_unimarc("<r><records/></r>", "").is_none());
    }

    #[test]
    fn reads_open_library_records() {
        let book = from_open_library(
            &json!({
                "title": "Introduction to Algorithms", "publish_date": "July 2009",
                "authors": [{"name": "Thomas H. Cormen"}, {"name": "Ludwig van Beethoven"}, {"name": "Platon"}],
                "publishers": [{"name": "[MIT Press]"}]
            }),
            "9780262033848",
        )
        .unwrap()
        .fields;
        assert_eq!(
            book.author,
            "Cormen, Thomas H.\nvan Beethoven, Ludwig\nPlaton"
        );
        assert_eq!(
            (book.date.as_str(), book.publisher.as_str()),
            ("2009", "MIT Press")
        );
    }
}
