//! Démarrage : l'écran d'accueil reste affiché tant que l'éditeur n'est pas prêt.

use std::{
    sync::Mutex,
    thread,
    time::{Duration, Instant},
};

use tauri::{ipc::Channel, AppHandle, Manager, State, WebviewWindow};

use crate::pdf::Compiler;

/// En dessous, l'écran d'accueil ne ferait que clignoter.
const SPLASH_DURATION: Duration = Duration::from_millis(1200);

/// Si l'interface ne répond pas, mieux vaut une fenêtre vide que l'on peut fermer
/// qu'un écran d'accueil sans fin.
const PATIENCE: Duration = Duration::from_secs(60);

#[derive(Default)]
pub struct Startup(Mutex<Progress>);

#[derive(Default)]
struct Progress {
    /// Part des fichiers LaTeX installés, de 0 à 1.
    files: f32,
    interface_loaded: bool,
    splash: Option<(Channel<f32>, Instant)>,
}

impl Startup {
    fn update(&self, change: impl FnOnce(&mut Progress)) {
        let mut progress = self.0.lock().unwrap();
        change(&mut progress);
        let interface = if progress.interface_loaded { 0.3 } else { 0.0 };
        if let Some((bar, _)) = &progress.splash {
            let _ = bar.send(0.2 + interface + 0.5 * progress.files);
        }
    }

    fn wait_for_splash(&self) {
        let shown = self.0.lock().unwrap().splash.as_ref().map(|(_, at)| *at);
        if let Some(shown) = shown {
            thread::sleep(SPLASH_DURATION.saturating_sub(shown.elapsed()));
        }
    }
}

/// Installe les fichiers LaTeX pendant que les fenêtres se chargent.
pub fn begin(app: &AppHandle) {
    let handle = app.clone();
    thread::spawn(move || install_files(&handle));
    let handle = app.clone();
    thread::spawn(move || {
        thread::sleep(PATIENCE);
        show_main_window(&handle);
    });
}

/// Appelée par l'écran d'accueil quand il est dessiné.
#[tauri::command]
pub fn show_splash(window: WebviewWindow, startup: State<'_, Startup>, on_progress: Channel<f32>) {
    let _ = window.show();
    startup.update(|progress| progress.splash = Some((on_progress, Instant::now())));
}

/// Appelée par l'interface dès qu'elle est chargée. Attend la fin de l'installation,
/// puis remplace l'écran d'accueil par l'éditeur.
#[tauri::command(async)]
pub fn finish_startup(app: AppHandle, startup: State<'_, Startup>) {
    startup.update(|progress| progress.interface_loaded = true);
    install_files(&app);
    startup.wait_for_splash();
    show_main_window(&app);
}

/// Si l'installation est déjà en cours, attend qu'elle se termine.
fn install_files(app: &AppHandle) {
    let startup = app.state::<Startup>();
    let installed = app
        .state::<Compiler>()
        .install_files(|files| startup.update(|progress| progress.files = files));
    match installed {
        Ok(()) => startup.update(|progress| progress.files = 1.0),
        // On peut écrire sans ces fichiers, et Tectonic saura les télécharger au premier PDF.
        Err(error) => eprintln!("Fichiers LaTeX non installés : {error}"),
    }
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
