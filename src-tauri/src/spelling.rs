//! Le correcteur orthographique : des dictionnaires Hunspell livrés avec l'application, pour
//! corriger pareil sur tous les systèmes, sans réseau, et les mots ajoutés par l'utilisateur.

use std::{
    collections::BTreeSet,
    fs, io,
    path::{Path, PathBuf},
    sync::{Mutex, OnceLock},
};

use spellbook::Dictionary;
use tauri::{AppHandle, Manager, State};

use crate::{documents::write_atomically, lang::Language};

const FILE: &str = "dictionary.txt";
const SUGGESTIONS: usize = 5;

macro_rules! dictionary {
    ($name:literal) => {
        Dictionary::new(
            include_str!(concat!("../dictionaries/", $name, "/words.aff")),
            include_str!(concat!("../dictionaries/", $name, "/words.dic")),
        )
        .expect("les dictionnaires livrés sont lisibles")
    };
}

/// En anglais, les orthographes américaine et britannique sont toutes deux justes.
fn dictionaries(language: Language) -> &'static [Dictionary] {
    static FRENCH: OnceLock<Vec<Dictionary>> = OnceLock::new();
    static ENGLISH: OnceLock<Vec<Dictionary>> = OnceLock::new();
    match language {
        Language::Fr => FRENCH.get_or_init(|| vec![dictionary!("fr")]),
        Language::En => ENGLISH.get_or_init(|| vec![dictionary!("en-us"), dictionary!("en-gb")]),
    }
}

/// Les dictionnaires n'emploient que l'apostrophe et le trait d'union du clavier.
fn plain(word: &str) -> String {
    word.replace(['’', 'ʼ'], "'").replace('\u{2011}', "-")
}

fn is_right(word: &str, language: Language, personal: &BTreeSet<String>) -> bool {
    let word = plain(word);
    let knows = |word: &str| {
        personal.contains(word)
            || personal.contains(&word.to_lowercase())
            || dictionaries(language)
                .iter()
                .any(|dictionary| dictionary.check(word))
    };
    // « peut-être » est un mot, « franco-belge » en est deux ; « l'API » finit par un mot ajouté.
    knows(&word)
        || (word.contains(['-', '\''])
            && word
                .split(['-', '\''])
                .all(|part| part.is_empty() || knows(part)))
        || word
            .split_once('\'')
            .is_some_and(|(article, rest)| article.chars().count() <= 2 && personal.contains(rest))
}

/// Les lettres qu'on oublie le plus souvent d'accentuer.
const ACCENTS: [&str; 5] = ["eéèêë", "aàâ", "iîï", "oô", "uùûü"];
const LETTERS: &str = "abcdefghijklmnopqrstuvwxyzéèêëàâîïôùûüçœ'";

/// Les fautes les plus courantes : un accent, ou une consonne doublée à tort ou simple à tort.
fn common_edits(word: &[char]) -> Vec<Vec<char>> {
    let mut found = Vec::new();
    for (i, letter) in word.iter().enumerate() {
        let variants = ACCENTS.iter().find(|variants| variants.contains(*letter));
        for variant in variants.iter().flat_map(|variants| variants.chars()) {
            if variant != *letter {
                let mut edited = word.to_vec();
                edited[i] = variant;
                found.push(edited);
            }
        }
        if *letter == 'c' {
            let mut edited = word.to_vec();
            edited[i] = 'ç';
            found.push(edited);
        }
        let mut edited = word.to_vec();
        if i > 0 && word[i - 1] == *letter {
            edited.remove(i);
        } else if "bcdfglmnprst".contains(*letter) {
            edited.insert(i, *letter);
        } else {
            continue;
        }
        found.push(edited);
    }
    found
}

/// Tous les mots à une faute de frappe : lettres inversées, en trop, remplacée ou oubliée.
fn all_edits(word: &[char]) -> Vec<Vec<char>> {
    let mut found = Vec::new();
    for i in 1..word.len() {
        let mut edited = word.to_vec();
        edited.swap(i - 1, i);
        found.push(edited);
    }
    for i in 0..word.len() {
        let mut edited = word.to_vec();
        edited.remove(i);
        found.push(edited);
    }
    for letter in LETTERS.chars() {
        for i in 0..=word.len() {
            let mut edited = word.to_vec();
            edited.insert(i, letter);
            found.push(edited);
            if i < word.len() {
                let mut edited = word.to_vec();
                edited[i] = letter;
                found.push(edited);
            }
        }
    }
    found
}

/// Les suggestions, de la faute la plus courante à la plus rare. Celles du dictionnaire seul sont
/// bien plus lentes, et manquent un mot qui cumule deux fautes courantes, comme « developement ».
fn suggest(word: &str, language: Language) -> Vec<String> {
    let word = plain(word);
    let is_capital = word.chars().next().is_some_and(char::is_uppercase);
    let letters: Vec<char> = word.to_lowercase().chars().collect();
    let write = |letters: Vec<char>| -> String {
        let mut letters = letters.into_iter();
        match letters.next() {
            Some(first) if is_capital => first.to_uppercase().chain(letters).collect(),
            first => first.into_iter().chain(letters).collect(),
        }
    };
    let dictionaries = dictionaries(language);
    let known = |edits: Vec<Vec<char>>| {
        let words = edits.into_iter().map(write);
        words
            .filter(|word| dictionaries.iter().any(|dictionary| dictionary.check(word)))
            .collect::<Vec<_>>()
    };
    let common = common_edits(&letters);
    let mut found = known(common.clone());
    found.extend(known(all_edits(&letters)));
    if found.is_empty() {
        found = common
            .iter()
            .flat_map(|word| known(common_edits(word)))
            .collect();
    }
    if found.is_empty() {
        found = common
            .iter()
            .flat_map(|word| known(all_edits(word)))
            .collect();
    }
    if found.is_empty() {
        for dictionary in dictionaries {
            let mut words = Vec::new();
            dictionary.suggest(&word, &mut words);
            found.append(&mut words);
        }
    }
    let mut seen = BTreeSet::new();
    // « works's » n'aide pas à corriger « workss ».
    let is_possessive = |found: &str| found.ends_with("'s") && !word.contains('\'');
    found.retain(|word| !is_possessive(word) && seen.insert(word.clone()));
    found.truncate(SUGGESTIONS);
    // Le document s'écrit avec l'apostrophe typographique.
    found
        .into_iter()
        .map(|word| word.replace('\'', "’"))
        .collect()
}

/// Les mots ajoutés par l'utilisateur, lus au premier besoin.
#[derive(Default)]
pub struct Personal(Mutex<Option<BTreeSet<String>>>);

fn file(app: &AppHandle) -> Result<PathBuf, String> {
    let folder = app
        .path()
        .app_data_dir()
        .map_err(|error| error.to_string())?;
    Ok(folder.join(FILE))
}

/// Un mot par ligne : le fichier se relit et se copie d'une machine à l'autre.
fn read(file: &Path) -> io::Result<BTreeSet<String>> {
    match fs::read_to_string(file) {
        Ok(text) => Ok(text
            .lines()
            .map(str::trim)
            .filter(|word| !word.is_empty())
            .map(str::to_owned)
            .collect()),
        Err(error) if error.kind() == io::ErrorKind::NotFound => Ok(BTreeSet::new()),
        Err(error) => Err(error),
    }
}

fn write(file: &Path, words: &BTreeSet<String>) -> io::Result<()> {
    if let Some(folder) = file.parent() {
        fs::create_dir_all(folder)?;
    }
    let text: String = words.iter().map(|word| format!("{word}\n")).collect();
    write_atomically(file, text.as_bytes())
}

impl Personal {
    /// Une liste illisible n'empêche pas de corriger, mais elle n'est pas remplacée par une liste vide.
    fn words(&self, file: &Path) -> BTreeSet<String> {
        let mut words = self.0.lock().unwrap();
        if words.is_none() {
            *words = read(file).ok();
        }
        words.clone().unwrap_or_default()
    }

    fn change(
        &self,
        file: &Path,
        change: impl FnOnce(&mut BTreeSet<String>),
    ) -> io::Result<Vec<String>> {
        let mut kept = self.0.lock().unwrap();
        let mut words = read(file)?;
        change(&mut words);
        write(file, &words)?;
        *kept = Some(words.clone());
        Ok(words.into_iter().collect())
    }
}

/// Les mots mal écrits parmi ceux qu'on lui donne.
#[tauri::command(async)]
pub fn check_words(
    app: AppHandle,
    personal: State<Personal>,
    words: Vec<String>,
    language: Language,
) -> Result<Vec<String>, String> {
    let known = personal.words(&file(&app)?);
    Ok(words
        .into_iter()
        .filter(|word| !is_right(word, language, &known))
        .collect())
}

#[tauri::command(async)]
pub fn suggest_words(word: String, language: Language) -> Vec<String> {
    suggest(&word, language)
}

#[tauri::command(async)]
pub fn list_words(app: AppHandle, personal: State<Personal>) -> Result<Vec<String>, String> {
    Ok(personal.words(&file(&app)?).into_iter().collect())
}

#[tauri::command(async)]
pub fn learn_word(
    app: AppHandle,
    personal: State<Personal>,
    word: String,
) -> Result<Vec<String>, String> {
    personal
        .change(&file(&app)?, |words| {
            words.insert(plain(word.trim()));
        })
        .map_err(|error| error.to_string())
}

#[tauri::command(async)]
pub fn forget_word(
    app: AppHandle,
    personal: State<Personal>,
    word: String,
) -> Result<Vec<String>, String> {
    personal
        .change(&file(&app)?, |words| {
            words.remove(&word);
        })
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn wrong<'a>(text: &'a str, language: Language) -> Vec<&'a str> {
        text.split(' ')
            .filter(|word| !is_right(word, language, &BTreeSet::new()))
            .collect()
    }

    #[test]
    fn finds_misspelled_words() {
        let french = "L’élève n'aurait peut-être pas vu aujourd’hui l’éffet franco-belge dont-il parlait Dit-il un œuvre langage languaje États-Unis Paris qu’elle";
        assert_eq!(wrong(french, Language::Fr), ["l’éffet", "languaje"]);
        let english = "The colour and the color weren’t realised or realized in a well-known langage Its O'Brien’s";
        assert_eq!(wrong(english, Language::En), ["langage"]);
    }

    #[test]
    fn suggests_the_right_word() {
        for (wrong, right, language) in [
            ("acceuil", "accueil", Language::Fr),
            ("Developement", "Développement", Language::Fr),
            ("l’éffet", "l’effet", Language::Fr),
            ("apparament", "apparemment", Language::Fr),
            ("quelquechose", "quelque chose", Language::Fr),
            ("recieve", "receive", Language::En),
        ] {
            let found = suggest(wrong, language);
            assert!(found.contains(&right.to_owned()), "{wrong} : {found:?}");
        }
    }

    #[test]
    fn keeps_the_words_of_the_user() {
        let folder = tempfile::tempdir().unwrap();
        let file = folder.path().join("OTex").join(FILE);
        let personal = Personal::default();
        assert_eq!(
            personal
                .change(&file, |words| {
                    words.insert("ribosomique".into());
                    words.insert("API".into());
                })
                .unwrap()
                .len(),
            2
        );
        let words = Personal::default().words(&file);
        for word in ["Ribosomique", "l’API", "ribosomique"] {
            assert!(is_right(word, Language::Fr, &words), "{word}");
        }
        assert_eq!(
            personal
                .change(&file, |words| {
                    words.remove("API");
                })
                .unwrap(),
            ["ribosomique"]
        );
    }
}
