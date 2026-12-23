//! La langue de l'interface, pour les fenêtres du système et les messages écrits ici.
//!
//! Un message sans partie variable reste en français : l'interface le traduit elle-même.

use std::sync::atomic::{AtomicBool, Ordering};

use serde::Deserialize;
use tauri::AppHandle;

#[derive(Clone, Copy, Debug, Deserialize, PartialEq)]
#[serde(rename_all = "lowercase")]
pub enum Language {
    Fr,
    En,
}

static IS_ENGLISH: AtomicBool = AtomicBool::new(false);

/// Celui des deux textes que l'utilisateur lit.
pub fn tr<T>(french: T, english: T) -> T {
    if IS_ENGLISH.load(Ordering::Relaxed) {
        english
    } else {
        french
    }
}

/// Appelée au démarrage et à chaque changement de langue.
#[tauri::command]
pub fn set_language(app: AppHandle, language: Language) {
    let is_english = language == Language::En;
    let _changed = IS_ENGLISH.swap(is_english, Ordering::Relaxed) != is_english;
    #[cfg(target_os = "macos")]
    if _changed {
        if let Ok(menu) = crate::mac_menu::build(&app) {
            let _ = app.set_menu(menu);
        }
    }
    #[cfg(not(target_os = "macos"))]
    let _ = app;
}
