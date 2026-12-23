//! La barre de menus de macOS, en haut de l'écran.
//!
//! Les menus de l'éditeur sont dans sa fenêtre. Ici, il n'y a que ce que macOS attend de toute
//! application, dont les commandes sans lesquelles Cmd+C et Cmd+V ne marchent pas dans les champs.

use tauri::{
    menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem as Item, Submenu},
    AppHandle, Emitter, Manager, Wry,
};

use crate::lang::tr;

const ABOUT: &str = "about";
const SETTINGS: &str = "settings";
const QUIT: &str = "quit";

pub fn build(app: &AppHandle) -> tauri::Result<Menu<Wry>> {
    let separator = || Item::separator(app);
    Menu::with_items(
        app,
        &[
            &Submenu::with_items(
                app,
                "OTex Editor",
                true,
                &[
                    &MenuItem::with_id(
                        app,
                        ABOUT,
                        tr("À propos d'OTex Editor", "About OTex Editor"),
                        true,
                        None::<&str>,
                    )?,
                    &separator()?,
                    &MenuItem::with_id(
                        app,
                        SETTINGS,
                        tr("Réglages…", "Settings…"),
                        true,
                        Some("Cmd+,"),
                    )?,
                    &separator()?,
                    &Item::hide(app, Some(tr("Masquer OTex Editor", "Hide OTex Editor")))?,
                    &Item::hide_others(app, Some(tr("Masquer les autres", "Hide Others")))?,
                    &Item::show_all(app, Some(tr("Tout afficher", "Show All")))?,
                    &separator()?,
                    // La commande toute faite quitterait sans proposer d'enregistrer.
                    &MenuItem::with_id(
                        app,
                        QUIT,
                        tr("Quitter OTex Editor", "Quit OTex Editor"),
                        true,
                        Some("Cmd+Q"),
                    )?,
                ],
            )?,
            &Submenu::with_items(
                app,
                tr("Édition", "Edit"),
                true,
                &[
                    &Item::cut(app, Some(tr("Couper", "Cut")))?,
                    &Item::copy(app, Some(tr("Copier", "Copy")))?,
                    &Item::paste(app, Some(tr("Coller", "Paste")))?,
                    &Item::select_all(app, Some(tr("Tout sélectionner", "Select All")))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                tr("Fenêtre", "Window"),
                true,
                &[
                    &Item::minimize(app, Some(tr("Placer dans le Dock", "Minimize")))?,
                    &Item::maximize(app, Some(tr("Réduire/agrandir", "Zoom")))?,
                    &Item::fullscreen(app, Some(tr("Plein écran", "Enter Full Screen")))?,
                    &separator()?,
                    &Item::close_window(app, Some(tr("Fermer", "Close")))?,
                ],
            )?,
        ],
    )
}

/// L'interface répond elle-même : elle sait si le document est enregistré.
pub fn on_event(app: &AppHandle, event: MenuEvent) {
    let is_starting = app.get_webview_window("splash").is_some();
    if is_starting {
        if event.id() == QUIT {
            app.exit(0);
        }
        return;
    }
    let _ = app.emit_to("main", "menu", event.id().as_ref());
}
