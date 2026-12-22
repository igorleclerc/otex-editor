//! Met en forme les citations et la liste des références, selon un style CSL.

use std::str::FromStr;
use std::sync::LazyLock;

use hayagriva::archive::{locales, ArchivedStyle};
use hayagriva::citationberg::taxonomy::Locator;
use hayagriva::citationberg::{
    FontStyle, FontVariant, FontWeight, IndependentStyle, Locale, LocaleCode, Style, VerticalAlign,
};
use hayagriva::types::{
    Date, EntryType, FormatString, MaybeTyped, PageRanges, Person, Publisher, QualifiedUrl,
};
use hayagriva::{
    BibliographyDriver, BibliographyRequest, CitationItem, CitationRequest, ElemChild,
    ElemChildren, Entry, Formatted, LocatorPayload, SpecificLocator,
};
use serde::{Deserialize, Serialize};

static LOCALES: LazyLock<Vec<Locale>> = LazyLock::new(locales);
static STYLE: LazyLock<IndependentStyle> =
    LazyLock::new(
        || match ArchivedStyle::AmericanPsychologicalAssociation.get() {
            Style::Independent(style) => style,
            Style::Dependent(_) => unreachable!("APA est un style complet"),
        },
    );

#[derive(Deserialize)]
#[serde(rename_all = "lowercase")]
enum SourceType {
    Book,
    Chapter,
    Article,
    Conference,
    Thesis,
    Report,
    Web,
}

/// Une source, telle que l'interface la garde. Un champ laissé vide est absent de la référence.
#[derive(Deserialize)]
pub struct Source {
    key: String,
    #[serde(rename = "type")]
    kind: SourceType,
    #[serde(flatten)]
    fields: Fields,
}

#[derive(Default, Deserialize)]
#[serde(default)]
struct Fields {
    author: String,
    title: String,
    date: String,
    publisher: String,
    edition: String,
    /// L'ouvrage, la revue, les actes ou le site qui contient la source.
    container: String,
    editor: String,
    volume: String,
    number: String,
    pages: String,
    genre: String,
    url: String,
    accessed: String,
    doi: String,
    isbn: String,
}

#[derive(Deserialize)]
pub struct CitedItem {
    key: String,
    page: String,
}

/// Un morceau de texte et sa mise en forme.
#[derive(Clone, Debug, Default, PartialEq, Serialize)]
pub struct Span {
    text: String,
    #[serde(skip_serializing_if = "is_false")]
    bold: bool,
    #[serde(skip_serializing_if = "is_false")]
    italic: bool,
    #[serde(skip_serializing_if = "is_false")]
    small_caps: bool,
    #[serde(skip_serializing_if = "is_false")]
    superscript: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    url: Option<String>,
}

fn is_false(value: &bool) -> bool {
    !value
}

#[derive(Serialize)]
pub struct Reference {
    key: String,
    text: Vec<Span>,
}

#[derive(Serialize)]
pub struct References {
    /// Le texte de chaque citation, dans l'ordre reçu.
    citations: Vec<Vec<Span>>,
    /// Les sources citées, dans l'ordre du style.
    list: Vec<Reference>,
}

/// `citations` contient les citations du document, dans l'ordre. Les sources inconnues sont ignorées.
#[tauri::command(async)]
pub fn format_references(sources: Vec<Source>, citations: Vec<Vec<CitedItem>>) -> References {
    let entries: Vec<Entry> = sources.iter().map(to_entry).collect();
    let locale = || Some(LocaleCode("fr-FR".into()));
    let mut driver = BibliographyDriver::new();
    for citation in &citations {
        let items = citation
            .iter()
            .filter_map(|item| {
                let entry = entries.iter().find(|entry| entry.key() == item.key)?;
                let page = item.page.trim();
                let locator = (!page.is_empty())
                    .then_some(SpecificLocator(Locator::Page, LocatorPayload::Str(page)));
                Some(CitationItem::with_locator(entry, locator))
            })
            .collect();
        driver.citation(CitationRequest::new(
            items,
            &STYLE,
            locale(),
            &LOCALES,
            None,
        ));
    }
    let rendered = driver.finish(BibliographyRequest {
        style: &STYLE,
        locale: locale(),
        locale_files: &LOCALES,
    });
    References {
        citations: rendered
            .citations
            .iter()
            .map(|item| to_spans(&item.citation))
            .collect(),
        list: rendered
            .bibliography
            .into_iter()
            .flat_map(|bibliography| bibliography.items)
            .map(|item| {
                let mut text = to_spans(&item.content);
                if let Some(source) = sources.iter().find(|source| source.key == item.key) {
                    reorder_date(&mut text, &source.fields.date);
                }
                Reference {
                    text,
                    key: item.key,
                }
            })
            .collect(),
    }
}

fn to_entry(source: &Source) -> Entry {
    let fields = &source.fields;
    let kind = match source.kind {
        SourceType::Book => EntryType::Book,
        SourceType::Chapter => EntryType::Chapter,
        SourceType::Article | SourceType::Conference => EntryType::Article,
        SourceType::Thesis => EntryType::Thesis,
        SourceType::Report => EntryType::Report,
        SourceType::Web => EntryType::Web,
    };
    let mut entry = Entry::new(&source.key, kind);
    if let Some(title) = text(&fields.title) {
        entry.set_title(title);
    }
    let authors = persons(&fields.author);
    if !authors.is_empty() {
        entry.set_authors(authors);
    }
    if let Ok(date) = Date::from_str(fields.date.trim()) {
        entry.set_date(date);
    }
    if let Some(genre) = text(&fields.genre) {
        entry.set_genre(genre);
    }
    if let Some(pages) = filled(&fields.pages) {
        entry.set_page_range(typed::<PageRanges>(pages));
    }
    if let Some(doi) = filled(&fields.doi) {
        entry.set_doi(doi.trim_start_matches("https://doi.org/").to_string());
    }
    if let Some(isbn) = filled(&fields.isbn) {
        entry.set_isbn(isbn.to_string());
    }
    if let Some(mut url) = filled(&fields.url).and_then(|url| QualifiedUrl::from_str(url).ok()) {
        url.visit_date = Date::from_str(fields.accessed.trim()).ok();
        entry.set_url(url);
    }

    let container = match source.kind {
        SourceType::Chapter => Some(EntryType::Book),
        SourceType::Article => Some(EntryType::Periodical),
        SourceType::Conference => Some(EntryType::Proceedings),
        SourceType::Web => Some(EntryType::Web),
        SourceType::Book | SourceType::Thesis | SourceType::Report => None,
    };
    let Some(kind) = container else {
        set_publication(&mut entry, fields);
        if let Some(number) = filled(&fields.number) {
            entry.set_keyed_serial_number("serial", number.to_string());
        }
        return entry;
    };
    let mut parent = Entry::new(&source.key, kind);
    if let Some(title) = text(&fields.container) {
        parent.set_title(title);
    }
    let editors = persons(&fields.editor);
    if !editors.is_empty() {
        parent.set_editors(editors);
    }
    if let Some(volume) = filled(&fields.volume) {
        parent.set_volume(typed(volume));
    }
    if let Some(number) = filled(&fields.number) {
        parent.set_issue(typed(number));
    }
    set_publication(&mut parent, fields);
    entry.set_parents(vec![parent]);
    entry
}

fn set_publication(entry: &mut Entry, fields: &Fields) {
    if let Some(name) = text(&fields.publisher) {
        entry.set_publisher(Publisher::new(Some(name), None));
    }
    if let Some(edition) = filled(&fields.edition) {
        entry.set_edition(typed(edition));
    }
}

fn filled(value: &str) -> Option<&str> {
    let value = value.trim();
    (!value.is_empty()).then_some(value)
}

/// Le texte est repris tel quel, sans y chercher de mise en forme.
fn text(value: &str) -> Option<FormatString> {
    filled(value).map(|value| value.to_string().into())
}

fn typed<T: FromStr>(value: &str) -> MaybeTyped<T> {
    value
        .parse()
        .map_or_else(|_| MaybeTyped::String(value.to_string()), MaybeTyped::Typed)
}

/// Une personne par ligne, « Nom, Prénom ». Sans virgule, c'est un organisme ou un nom seul.
fn persons(lines: &str) -> Vec<Person> {
    lines
        .lines()
        .filter_map(filled)
        .map(|line| {
            let (name, given_name) = match line.split_once(',') {
                Some((name, given)) => (name.trim(), filled(given)),
                None => (line, None),
            };
            Person {
                name: name.to_string(),
                given_name: given_name.map(String::from),
                prefix: None,
                suffix: None,
                comma_suffix: false,
                alias: None,
            }
        })
        .collect()
}

const MONTHS: [&str; 12] = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
];

/// APA garde l'ordre anglais, « (2020, mai 12) ». En français, le jour vient avant le mois.
fn reorder_date(spans: &mut [Span], date: &str) {
    let mut parts = date
        .trim()
        .splitn(3, '-')
        .skip(1)
        .map(|part| part.parse::<usize>().ok());
    let (Some(Some(month)), Some(Some(day))) = (parts.next(), parts.next()) else {
        return;
    };
    let Some(month) = month.checked_sub(1).and_then(|index| MONTHS.get(index)) else {
        return;
    };
    let ordinal = if day == 1 { "er" } else { "" };
    for span in spans {
        span.text = span.text.replacen(
            &format!(", {month} {day})"),
            &format!(", {day}{ordinal} {month})"),
            1,
        );
    }
}

fn to_spans(children: &ElemChildren) -> Vec<Span> {
    let mut spans = Vec::new();
    collect(children, &mut spans);
    if let Some(first) = spans.first_mut() {
        first.text = first.text.trim_start().to_string();
    }
    if let Some(last) = spans.last_mut() {
        last.text = last.text.trim_end().to_string();
    }
    spans.retain(|span| !span.text.is_empty());
    spans
}

fn collect(children: &ElemChildren, spans: &mut Vec<Span>) {
    for child in &children.0 {
        match child {
            ElemChild::Text(formatted) => push(formatted, None, spans),
            ElemChild::Link { text, url } => push(text, Some(url), spans),
            ElemChild::Elem(elem) => collect(&elem.children, spans),
            ElemChild::Markup(text) => push_text(text, &Span::default(), spans),
            ElemChild::Transparent { .. } => {}
        }
    }
}

fn push(formatted: &Formatted, url: Option<&String>, spans: &mut Vec<Span>) {
    let formatting = &formatted.formatting;
    let model = Span {
        text: String::new(),
        bold: formatting.font_weight == FontWeight::Bold,
        italic: formatting.font_style == FontStyle::Italic,
        small_caps: formatting.font_variant == FontVariant::SmallCaps,
        superscript: formatting.vertical_align == VerticalAlign::Sup,
        url: url.cloned(),
    };
    push_text(&formatted.text, &model, spans);
}

/// Ajoute du texte. Les lettres en exposant d'Unicode (« 2ᵉ ») manquent dans beaucoup de polices :
/// elles deviennent de vraies lettres mises en exposant.
fn push_text(text: &str, model: &Span, spans: &mut Vec<Span>) {
    for character in text.chars() {
        let (character, raised) = match character {
            'ᵉ' => ('e', true),
            'ʳ' => ('r', true),
            'ᵒ' => ('o', true),
            // La version française des styles met un trait d’union insécable entre deux pages.
            '\u{2011}' => ('–', false),
            '\n' => (' ', false),
            other => (other, false),
        };
        let superscript = model.superscript || raised;
        match spans.last_mut() {
            Some(last)
                if last.superscript == superscript
                    && Span {
                        text: String::new(),
                        superscript: model.superscript,
                        ..last.clone()
                    } == *model =>
            {
                last.text.push(character)
            }
            _ => spans.push(Span {
                text: character.to_string(),
                superscript,
                ..model.clone()
            }),
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn format(sources: &str, citations: &str) -> References {
        format_references(
            serde_json::from_str(sources).unwrap(),
            serde_json::from_str(citations).unwrap(),
        )
    }

    /// Le texte, avec l'italique entre étoiles et les exposants après un accent circonflexe.
    fn plain(spans: &[Span]) -> String {
        spans
            .iter()
            .map(|span| match span {
                Span { italic: true, .. } => format!("*{}*", span.text),
                Span {
                    superscript: true, ..
                } => format!("^{}", span.text),
                _ => span.text.clone(),
            })
            .collect()
    }

    fn reference(source: &str) -> String {
        let source = format!(r#"[{{"key":"a",{source}}}]"#);
        plain(&format(&source, r#"[[{"key":"a","page":""}]]"#).list[0].text)
    }

    #[test]
    fn formats_each_type_of_source() {
        let cases = [
            (
                r#""type":"book","author":"Lamport, Leslie","title":"LaTeX & *co*","date":"1994","edition":"2","publisher":"Addison-Wesley""#,
                "Lamport, L. (1994). *LaTeX & *co** (2^e éd.). Addison-Wesley.",
            ),
            (
                r#""type":"article","author":"Dupont, Éloïse\nMartin, Jean","title":"Écrire","date":"2020","container":"Revue","volume":"12","number":"3","pages":"10-25","doi":"10.1/a""#,
                "Dupont, É., & Martin, J. (2020). Écrire. *Revue*, *12*(3), 10–25. https://doi.org/10.1/a",
            ),
            (
                r#""type":"chapter","author":"Dupont, Éloïse","title":"Un chapitre","date":"2020","container":"Un livre","editor":"Martin, Jean","pages":"10-25","publisher":"Seuil""#,
                "Dupont, É. (2020). Un chapitre. In J. Martin (éd.), *Un livre* (p. 10–25). Seuil.",
            ),
            (
                r#""type":"thesis","author":"Dupont, Éloïse","title":"Ma thèse","date":"2020","genre":"Thèse de doctorat","publisher":"Sorbonne Université""#,
                "Dupont, É. (2020). *Ma thèse* [Thèse de doctorat]. Sorbonne Université.",
            ),
            (
                r#""type":"report","author":"Ministère de la Culture","title":"Un rapport","date":"2020","number":"12","url":"https://a.fr/b""#,
                "Ministère de la Culture. (2020). *Un rapport* (N^o 12). https://a.fr/b",
            ),
            (
                r#""type":"web","author":"Dupont, Éloïse","title":"Une page","date":"2020-05-12","container":"Le Monde","url":"https://a.fr/b","accessed":"2026-12-22""#,
                "Dupont, É. (2020, 12 mai). *Une page*. Le Monde. https://a.fr/b",
            ),
            (
                r#""type":"conference","author":"Dupont, Éloïse","title":"Une communication","date":"2020","container":"Actes","pages":"3-9""#,
                "Dupont, É. (2020). Une communication. *Actes*, 3–9.",
            ),
        ];
        for (source, expected) in cases {
            assert_eq!(reference(source), expected);
        }
    }

    #[test]
    fn cites_several_sources_with_a_page() {
        let sources = r#"[{"key":"b","type":"book","author":"Zola, Émile","title":"B","date":"1880"},
            {"key":"a","type":"book","author":"Hugo, Victor","title":"A"},{"key":"c","type":"book","title":"C"}]"#;
        let citations = r#"[[{"key":"b","page":"12-14"}],[{"key":"b","page":""},{"key":"a","page":""}],[{"key":"x","page":""}],[]]"#;
        let references = format(sources, citations);
        let texts: Vec<_> = references
            .citations
            .iter()
            .map(|citation| plain(citation))
            .collect();
        assert_eq!(
            texts,
            [
                "(Zola, 1880, p. 12–14)",
                "(Hugo, s.\u{a0}d.; Zola, 1880)",
                "",
                ""
            ]
        );
        assert_eq!(
            references
                .list
                .iter()
                .map(|r| r.key.as_str())
                .collect::<Vec<_>>(),
            ["a", "b"]
        );
    }
}
