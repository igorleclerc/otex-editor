//! La barre de menus de macOS, en haut de l'écran.
//!
//! Les menus de l'éditeur sont dans sa fenêtre. Ici, il n'y a que ce que macOS attend de toute
//! application, dont les commandes sans lesquelles Cmd+C et Cmd+V ne marchent pas dans les champs.

use tauri::{
    menu::{Menu, MenuEvent, MenuItem, PredefinedMenuItem as Item, Submenu},
    AppHandle, Emitter, Manager, Wry,
};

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
                    &MenuItem::with_id(app, ABOUT, "À propos d'OTex Editor", true, None::<&str>)?,
                    &separator()?,
                    &MenuItem::with_id(app, SETTINGS, "Réglages…", true, Some("Cmd+,"))?,
                    &separator()?,
                    &Item::hide(app, Some("Masquer OTex Editor"))?,
                    &Item::hide_others(app, Some("Masquer les autres"))?,
                    &Item::show_all(app, Some("Tout afficher"))?,
                    &separator()?,
                    // La commande toute faite quitterait sans proposer d'enregistrer.
                    &MenuItem::with_id(app, QUIT, "Quitter OTex Editor", true, Some("Cmd+Q"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Édition",
                true,
                &[
                    &Item::cut(app, Some("Couper"))?,
                    &Item::copy(app, Some("Copier"))?,
                    &Item::paste(app, Some("Coller"))?,
                    &Item::select_all(app, Some("Tout sélectionner"))?,
                ],
            )?,
            &Submenu::with_items(
                app,
                "Fenêtre",
                true,
                &[
                    &Item::minimize(app, Some("Placer dans le Dock"))?,
                    &Item::maximize(app, Some("Réduire/agrandir"))?,
                    &Item::fullscreen(app, Some("Plein écran"))?,
                    &separator()?,
                    &Item::close_window(app, Some("Fermer"))?,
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
