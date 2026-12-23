//! Met en forme les citations et la liste des références, selon un style CSL.

use std::str::FromStr;
use std::sync::{LazyLock, OnceLock};

use crate::lang::Language;
use hayagriva::archive::{locales, ArchivedStyle};
use hayagriva::citationberg::taxonomy::Locator;
use hayagriva::citationberg::{
    FontStyle, FontVariant, FontWeight, IndependentStyle, Locale, LocaleCode, Style, VerticalAlign,
};
use hayagriva::types::{
    Date, EntryType, FormatString, MaybeTyped, PageRanges, Person, Publisher, QualifiedUrl,
};
use hayagriva::{
    BibliographyDriver, BibliographyRequest, CitationItem, CitationRequest, CitePurpose, ElemChild,
    ElemChildren, Entry, Formatted, LocatorPayload, SpecificLocator,
};
use serde::{Deserialize, Serialize};

static LOCALES: LazyLock<Vec<Locale>> = LazyLock::new(locales);
/// Un style de citation, sous le nom que lui donne l'interface.
#[derive(Clone, Copy, Deserialize)]
#[serde(rename_all = "kebab-case")]
pub enum StyleName {
    Apa,
    Ieee,
    Iso690AuthorDate,
    Iso690Numeric,
    ChicagoAuthorDate,
    Biblatex,
    BiblatexInitials,
}

impl StyleName {
    /// Lire un style prend du temps : chacun n'est lu qu'une fois.
    fn load(self, language: Language) -> &'static IndependentStyle {
        static STYLES: [[OnceLock<IndependentStyle>; 7]; 2] =
            [const { [const { OnceLock::new() }; 7] }; 2];
        let biblatex = || match language {
            Language::Fr => BIBLATEX.to_string(),
            Language::En => english_biblatex(),
        };
        STYLES[language as usize][self as usize].get_or_init(|| {
            let archived = match self {
                Self::Iso690AuthorDate if language == Language::En => {
                    ArchivedStyle::Iso690AuthorDate
                }
                Self::Iso690Numeric if language == Language::En => ArchivedStyle::Iso690Numeric,
                Self::Apa => ArchivedStyle::AmericanPsychologicalAssociation,
                Self::Ieee => ArchivedStyle::InstituteOfElectricalAndElectronicsEngineers,
                Self::ChicagoAuthorDate => ArchivedStyle::ChicagoAuthorDate,
                // Hayagriva n'a que la version anglaise d'ISO 690.
                Self::Iso690AuthorDate => {
                    return parse_style(include_str!("../styles/iso690-author-date-fr.csl"))
                }
                // Le style « authoryear » de BibLaTeX, que suivent les fichiers `.tex` écrits ailleurs.
                Self::Biblatex => return parse_style(&biblatex()),
                Self::BiblatexInitials => {
                    return parse_style(
                        &biblatex().replace("initialize=\"false\"", "initialize-with=\". \""),
                    )
                }
                Self::Iso690Numeric => {
                    return parse_style(include_str!("../styles/iso690-numeric-fr.csl"))
                }
            };
            match archived.get() {
                Style::Independent(style) => style,
                Style::Dependent(_) => unreachable!("ces styles sont complets"),
            }
        })
    }
}

const BIBLATEX: &str = include_str!("../styles/biblatex-authoryear.csl");

/// Le même style avec babel en anglais : les mots propres au français laissent la place à ceux de la langue.
fn english_biblatex() -> String {
    let (before, rest) = BIBLATEX
        .split_once("<locale>")
        .expect("le style a ses mots");
    let (_, after) = rest.split_once("</locale>").expect("le style a ses mots");
    format!("{before}{after}")
        .replace("fr-FR", "en-US")
        .replace("value=\"éd\"", "value=\"ed\"")
}

fn parse_style(xml: &str) -> IndependentStyle {
    IndependentStyle::from_xml(xml).expect("les styles livrés avec l'application sont valides")
}

#[derive(Clone, Copy, Debug, Deserialize, PartialEq, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum SourceType {
    Book,
    Chapter,
    Article,
    Conference,
    Thesis,
    Report,
    Web,
}

/// Une source, telle que l'interface la garde. Un champ laissé vide est absent de la référence.
#[derive(Debug, Deserialize, PartialEq, Serialize)]
pub struct Source {
    pub key: String,
    #[serde(rename = "type")]
    pub kind: SourceType,
    #[serde(flatten)]
    pub fields: Fields,
}

#[derive(Debug, Default, Deserialize, PartialEq, Serialize)]
#[serde(default)]
pub struct Fields {
    pub author: String,
    pub title: String,
    pub date: String,
    pub publisher: String,
    pub place: String,
    pub edition: String,
    /// L'ouvrage, la revue, les actes ou le site qui contient la source.
    pub container: String,
    pub editor: String,
    pub volume: String,
    pub number: String,
    pub pages: String,
    pub genre: String,
    pub url: String,
    pub accessed: String,
    pub doi: String,
    pub isbn: String,
}

#[derive(Deserialize)]
pub struct CitedItem {
    key: String,
    page: String,
    /// L'auteur fait partie de la phrase : « Lamport (1994) ».
    #[serde(default)]
    prose: bool,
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
    /// Le numéro de la référence, pour les styles qui l'écrivent dans la marge.
    label: Vec<Span>,
    text: Vec<Span>,
}

#[derive(Serialize)]
pub struct References {
    /// Le texte de chaque citation, dans l'ordre reçu.
    citations: Vec<Vec<Span>>,
    /// Les sources citées, dans l'ordre du style.
    list: Vec<Reference>,
    /// Les lignes d'une référence sont en retrait, sauf la première.
    hanging: bool,
}

/// `citations` contient les citations du document, dans l'ordre. Les sources inconnues sont ignorées.
#[tauri::command(async)]
pub fn format_references(
    style: StyleName,
    language: Language,
    sources: Vec<Source>,
    citations: Vec<Vec<CitedItem>>,
) -> References {
    let entries: Vec<Entry> = sources
        .iter()
        .map(|source| to_entry(source, style, language))
        .collect();
    let csl = style.load(language);
    let code = match language {
        Language::Fr => "fr-FR",
        Language::En => "en-US",
    };
    let locale = || Some(LocaleCode(code.into()));
    let mut driver = BibliographyDriver::new();
    // BibLaTeX donne « 2026a » au premier de la liste des références, et Hayagriva au premier cité :
    // une citation de plus, dans l'ordre de la liste, les met d'accord.
    let is_biblatex = matches!(style, StyleName::Biblatex | StyleName::BiblatexInitials);
    if is_biblatex {
        let mut cited: Vec<_> = sources
            .iter()
            .zip(&entries)
            .filter(|(source, _)| {
                citations
                    .iter()
                    .flatten()
                    .any(|item| item.key == source.key)
            })
            .collect();
        cited.sort_by_cached_key(|(Source { fields, .. }, _)| {
            let year: String = fields.date.trim().chars().take(4).collect();
            (
                fields.author.to_lowercase(),
                year,
                fields.title.to_lowercase(),
            )
        });
        let items = cited
            .into_iter()
            .map(|(_, entry)| CitationItem::with_entry(entry))
            .collect();
        driver.citation(CitationRequest::new(items, csl, locale(), &LOCALES, None));
    }
    for citation in &citations {
        let items = citation
            .iter()
            .filter_map(|item| {
                let entry = entries.iter().find(|entry| entry.key() == item.key)?;
                let page = item.page.trim();
                let locator = (!page.is_empty())
                    .then_some(SpecificLocator(Locator::Page, LocatorPayload::Str(page)));
                let cited = CitationItem::with_locator(entry, locator);
                Some(if item.prose {
                    cited.kind(CitePurpose::Prose)
                } else {
                    cited
                })
            })
            .collect();
        driver.citation(CitationRequest::new(items, csl, locale(), &LOCALES, None));
    }
    let rendered = driver.finish(BibliographyRequest {
        style: csl,
        locale: locale(),
        locale_files: &LOCALES,
    });
    let citations = rendered
        .citations
        .iter()
        .skip(usize::from(is_biblatex))
        .map(|item| to_spans(&item.citation))
        .collect();
    let Some(bibliography) = rendered.bibliography else {
        return References {
            citations,
            list: Vec::new(),
            hanging: false,
        };
    };
    let list = bibliography
        .items
        .into_iter()
        .map(|item| {
            let mut text = to_spans(&item.content);
            let source = sources.iter().find(|source| source.key == item.key);
            if let (Some(source), Language::Fr) = (source, language) {
                reorder_date(&mut text, &source.fields.date);
            }
            for span in &mut text {
                // Le style ISO 690 ajoute un point à une abréviation qui en a déjà un.
                span.text = span.text.replace("éd..", "éd.");
            }
            let label = match (item.first_field, style) {
                (Some(field), _) => to_spans(&ElemChildren(vec![field])),
                (None, StyleName::Iso690Numeric) => split_number(&mut text).into_iter().collect(),
                _ => Vec::new(),
            };
            Reference {
                key: item.key,
                label,
                text,
            }
        })
        .collect();
    References {
        citations,
        list,
        hanging: bibliography.hanging_indent,
    }
}

fn to_entry(source: &Source, style: StyleName, language: Language) -> Entry {
    let fields = &source.fields;
    let kind = match source.kind {
        SourceType::Book => EntryType::Book,
        SourceType::Chapter | SourceType::Conference => EntryType::Chapter,
        SourceType::Article => EntryType::Article,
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

    // Chicago écrirait le nom du site après l'auteur, entre parenthèses.
    if source.kind == SourceType::Web && matches!(style, StyleName::ChicagoAuthorDate) {
        if let Some(site) = text(&fields.container) {
            entry.set_publisher(Publisher::new(Some(site), None));
        }
        return entry;
    }

    let container = match source.kind {
        SourceType::Chapter | SourceType::Conference => Some(EntryType::Book),
        SourceType::Article => Some(EntryType::Periodical),
        SourceType::Web => Some(EntryType::Web),
        SourceType::Book | SourceType::Thesis | SourceType::Report => None,
    };
    let Some(kind) = container else {
        set_publication(&mut entry, fields, style, language);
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
    set_publication(&mut parent, fields, style, language);
    entry.set_parents(vec![parent]);
    entry
}

fn set_publication(entry: &mut Entry, fields: &Fields, style: StyleName, language: Language) {
    let (name, place) = (text(&fields.publisher), text(&fields.place));
    if name.is_some() || place.is_some() {
        entry.set_publisher(Publisher::new(name, place));
    }
    if let Some(edition) = filled(&fields.edition) {
        entry.set_edition(match edition.parse::<u32>() {
            // ISO 690 reprend l'édition telle quelle.
            Ok(number)
                if matches!(
                    style,
                    StyleName::Iso690AuthorDate | StyleName::Iso690Numeric
                ) =>
            {
                MaybeTyped::String(match (language, number) {
                    (Language::Fr, 1) => "1ʳᵉ éd".into(),
                    (Language::Fr, _) => format!("{number}ᵉ éd"),
                    (Language::En, _) => format!("{number}{} ed", ordinal(number)),
                })
            }
            _ => typed(edition),
        });
    }
}

/// La fin d'un ordinal anglais, comme dans « 2nd ».
fn ordinal(number: u32) -> &'static str {
    match (number % 10, number % 100) {
        (_, 11..=13) => "th",
        (1, _) => "st",
        (2, _) => "nd",
        (3, _) => "rd",
        _ => "th",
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

/// APA et Chicago gardent l'ordre anglais, « mai 12 ». En français, le jour vient avant le mois.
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
    let english = format!("{month} {day}");
    let ordinal = if day == 1 { "er" } else { "" };
    for Span { text, .. } in spans {
        // « mai 20 » se trouve aussi au début de « mai 2020 ».
        let found = text
            .match_indices(&english)
            .map(|(start, _)| start..start + english.len())
            .find(|range| !text[range.end..].starts_with(|next: char| next.is_ascii_digit()));
        if let Some(range) = found {
            text.replace_range(range, &format!("{day}{ordinal} {month}"));
        }
    }
}

/// Le style ISO 690 numérique écrit « 1. » au début du texte : c'est un numéro à mettre dans la marge.
fn split_number(text: &mut [Span]) -> Option<Span> {
    let first = text.first_mut()?;
    let (number, rest) = first.text.split_once(". ")?;
    let label = Span {
        text: format!("{number}."),
        ..Span::default()
    };
    number.parse::<u32>().ok()?;
    first.text = rest.to_string();
    Some(label)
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
        // Les styles laissent parfois deux espaces, là où une information manque.
        let last = spans.last().and_then(|span| span.text.chars().last());
        if character == ' ' && last == Some(' ') {
            continue;
        }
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
            StyleName::Apa,
            Language::Fr,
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
                "Dupont, É. (2020). Une communication. In *Actes* (p. 3–9).",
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

    /// Sans distinguer les espaces insécables, illisibles dans un test.
    fn spaced(spans: &[Span]) -> String {
        plain(spans).replace('\u{a0}', " ")
    }

    fn formatted(style: StyleName) -> (Vec<String>, Vec<String>) {
        let sources = r#"[
            {"key":"a","type":"book","author":"Lamport, Leslie","title":"LaTeX","date":"1994","edition":"2","publisher":"Addison-Wesley","place":"Reading"},
            {"key":"b","type":"article","author":"Dupont, Éloïse\nMartin, Jean","title":"Écrire","date":"2020","container":"Revue","volume":"12","number":"3","pages":"10-25"},
            {"key":"c","type":"chapter","author":"Zola, Émile","title":"Un chapitre","date":"2021","container":"Un livre","editor":"Martin, Jean","publisher":"Seuil"},
            {"key":"d","type":"web","author":"Sand, George","title":"Une page","date":"2020-05-20","container":"Le Monde","url":"https://a.fr/b","accessed":"2026-12-22"}
        ]"#;
        let citations = r#"[[{"key":"b","page":""}],[{"key":"a","page":"12"}],[{"key":"c","page":""},{"key":"d","page":""}]]"#;
        let references = format_references(
            style,
            Language::Fr,
            serde_json::from_str(sources).unwrap(),
            serde_json::from_str(citations).unwrap(),
        );
        let list = references
            .list
            .iter()
            .map(|item| format!("{}|{}", spaced(&item.label), spaced(&item.text)));
        (
            references
                .citations
                .iter()
                .map(|citation| spaced(citation))
                .collect(),
            list.collect(),
        )
    }

    #[test]
    fn numbers_references_in_ieee() {
        let (citations, list) = formatted(StyleName::Ieee);
        assert_eq!(citations, ["[1]", "[2, p. 12]", "[3], [4]"]);
        assert_eq!(
            list,
            [
                "[1]|É. Dupont et J. Martin, « Écrire », *Revue*, vol. 12, n^o 3, p. 10–25, 2020.",
                "[2]|L. Lamport, *LaTeX*, 2^e éd. Reading: Addison-Wesley, 1994.",
                "[3]|É. Zola, « Un chapitre », in *Un livre*, J. Martin, Éd., Seuil, 2021.",
                "[4]|G. Sand, « Une page », Le Monde. Consulté le: 22 décembre 2026. [En ligne]. Disponible sur: https://a.fr/b",
            ]
        );
    }

    #[test]
    fn writes_iso_690_in_french() {
        let (citations, list) = formatted(StyleName::Iso690AuthorDate);
        assert_eq!(
            citations,
            [
                "(Dupont, Martin 2020)",
                "(Lamport 1994, p. 12)",
                "(Zola 2021; Sand 2020)"
            ]
        );
        assert_eq!(
            list[1],
            "|LAMPORT, Leslie, 1994. *LaTeX*. 2^e éd. Reading : Addison-Wesley."
        );
        assert_eq!(
            list[3],
            "|ZOLA, Émile, 2021. Un chapitre. In : MARTIN, Jean (éd.), *Un livre*. Seuil."
        );

        let (citations, list) = formatted(StyleName::Iso690Numeric);
        assert_eq!(citations, ["(1)", "(2, p. 12)", "(3, 4)"]);
        assert_eq!(
            list[0],
            "1.|DUPONT, Éloïse et MARTIN, Jean. Écrire. *Revue*. 2020. Vol. 12, n° 3, pp. 10–25."
        );
    }

    /// Ce qu'écrit BibLaTeX, sans virgule avant l'année et avec les noms en petites capitales.
    #[test]
    fn writes_like_biblatex() {
        let (citations, list) = formatted(StyleName::Biblatex);
        assert_eq!(
            citations,
            [
                "(Dupont et Martin 2020)",
                "(Lamport 1994, p. 12)",
                "(Zola 2021 ; Sand 2020)"
            ]
        );
        assert_eq!(
            list,
            [
                "|Dupont, Éloïse et Jean Martin (2020). « Écrire ». In : *Revue* 12.3, p. 10–25.",
                "|Lamport, Leslie (1994). *LaTeX*. 2^e éd. Reading : Addison-Wesley.",
                "|Sand, George (20 mai 2020). *Une page*. URL : https://a.fr/b (visité le 22/12/2026).",
                "|Zola, Émile (2021). « Un chapitre ». In : *Un livre*. Sous la dir. de Jean Martin. Seuil.",
            ]
        );
        let (_, list) = formatted(StyleName::BiblatexInitials);
        assert!(list[0].starts_with("|Dupont, É. et J. Martin (2020)."));

        let sources = r#"[{"key":"z","type":"web","author":"Le Siècle","title":"Pannes","date":"2026-01-02"},
            {"key":"a","type":"web","author":"Le Siècle","title":"Avions","date":"2026-05-02"}]"#;
        let references = format_references(
            StyleName::Biblatex,
            Language::Fr,
            serde_json::from_str(sources).unwrap(),
            serde_json::from_str(r#"[[{"key":"z","page":""}],[{"key":"a","page":""}]]"#).unwrap(),
        );
        let citations: Vec<_> = references.citations.iter().map(|c| spaced(c)).collect();
        assert_eq!(citations, ["(Le Siècle 2026b)", "(Le Siècle 2026a)"]);
    }

    #[test]
    fn writes_chicago_dates_in_french() {
        let (citations, list) = formatted(StyleName::ChicagoAuthorDate);
        assert_eq!(
            citations,
            [
                "(Dupont et Martin 2020)",
                "(Lamport 1994, 12)",
                "(Zola 2021; Sand 2020)"
            ]
        );
        assert_eq!(
            list[2],
            "|Sand, George. 2020. « Une page ». Le Monde, 20 mai. https://a.fr/b."
        );
    }

    #[test]
    fn follows_the_language_of_the_document() {
        let first = |style| {
            let references = format_references(
                style,
                Language::En,
                serde_json::from_str(
                    r#"[{"key":"l","type":"book","author":"Lamport, Leslie\nKnuth, Donald","title":"LaTeX","date":"1994-05-20","edition":"2","publisher":"Addison-Wesley"}]"#,
                )
                .unwrap(),
                serde_json::from_str(r#"[[{"key":"l","page":"12"}]]"#).unwrap(),
            );
            (
                spaced(&references.citations[0]),
                spaced(&references.list[0].text),
            )
        };
        for style in [
            StyleName::Apa,
            StyleName::Ieee,
            StyleName::Iso690AuthorDate,
            StyleName::Iso690Numeric,
            StyleName::ChicagoAuthorDate,
            StyleName::Biblatex,
            StyleName::BiblatexInitials,
        ] {
            let (citation, text) = first(style);
            assert!(!citation.contains(" et "), "{citation}");
            assert!(!text.contains("éd") && !text.contains(" et "), "{text}");
            assert!(text.contains("ed."), "{text}");
        }
    }
}
