//! Démarrage : un petit écran d'accueil reste affiché tant que l'éditeur n'est pas prêt.

use std::{thread, time::Duration};

use tauri::{AppHandle, Manager, State};

use crate::pdf::Compiler;

/// Appelée par l'interface dès qu'elle est chargée. Installe ce qui manque, puis montre l'éditeur.
#[tauri::command(async)]
pub fn finish_startup(app: AppHandle, compiler: State<'_, Compiler>) {
    // On peut écrire sans ces fichiers, et Tectonic saura les télécharger au premier PDF.
    if let Err(error) = compiler.install_files() {
        eprintln!("Fichiers LaTeX non installés : {error}");
    }
    show_main_window(&app);
}

/// Si l'interface ne répond pas, mieux vaut une fenêtre vide que l'on peut fermer
/// qu'un écran d'accueil sans fin.
pub fn show_main_window_if_stuck(app: AppHandle) {
    thread::spawn(move || {
        thread::sleep(Duration::from_secs(60));
        show_main_window(&app);
    });
}

fn show_main_window(app: &AppHandle) {
    // Sans écran d'accueil, le démarrage est déjà fini : ne pas reprendre le focus.
    let Some(splash) = app.get_webview_window("splash") else {
        return;
    };
    if let Some(main) = app.get_webview_window("main") {
        let _ = main.show();
        let _ = main.set_focus();
    }
    let _ = splash.destroy();
}
