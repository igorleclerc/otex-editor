//! Démarrage : l'écran d'accueil reste affiché tant que l'éditeur n'est pas prêt.

use std::{
    sync::{Condvar, Mutex},
    thread,
    time::{Duration, Instant},
};

use serde::Serialize;
use tauri::{ipc::Channel, AppHandle, Manager, State, WebviewWindow};

use crate::{pdf::Compiler, update};

/// En dessous, l'écran d'accueil ne ferait que clignoter.
const SPLASH_DURATION: Duration = Duration::from_millis(1200);

/// Si l'interface ne répond pas, mieux vaut une fenêtre vide que l'on peut fermer
/// qu'un écran d'accueil sans fin.
const PATIENCE: Duration = Duration::from_secs(60);

#[derive(Default)]
pub struct Startup {
    progress: Mutex<Progress>,
    update_over: Condvar,
}

/// Ce que montre l'écran d'accueil.
#[derive(Clone, Serialize)]
pub struct Shown {
    /// L'avancement de la barre, de 0 à 1.
    progress: f32,
    /// La version en cours de téléchargement.
    update: Option<String>,
}

#[derive(Default)]
struct Progress {
    /// Part des fichiers LaTeX installés, de 0 à 1.
    files: f32,
    interface_loaded: bool,
    splash: Option<(Channel<Shown>, Instant)>,
    /// La version en cours de téléchargement et la part déjà reçue, de 0 à 1.
    update: Option<(String, f32)>,
    /// L'application est à jour, ou le restera pour cette fois.
    is_update_over: bool,
}

impl Startup {
    fn update(&self, change: impl FnOnce(&mut Progress)) {
        let mut progress = self.progress.lock().unwrap();
        change(&mut progress);
        let interface = if progress.interface_loaded { 0.3 } else { 0.0 };
        if let Some((screen, _)) = &progress.splash {
            let _ = screen.send(match &progress.update {
                Some((version, received)) => Shown {
                    progress: *received,
                    update: Some(version.clone()),
                },
                None => Shown {
                    progress: 0.2 + interface + 0.5 * progress.files,
                    update: None,
                },
            });
        }
    }

    /// Annonce le téléchargement d'une version, ou sa fin.
    pub fn show_update(&self, version: Option<&str>) {
        self.update(|progress| progress.update = version.map(|version| (version.to_owned(), 0.0)));
    }

    pub fn show_download(&self, share: f32) {
        self.update(|progress| {
            if let Some((_, received)) = &mut progress.update {
                *received = share;
            }
        });
    }

    /// L'éditeur ne s'ouvre pas pendant une mise à jour, qui redémarre l'application.
    fn wait_for_update(&self) {
        let progress = self.progress.lock().unwrap();
        let _over = self
            .update_over
            .wait_while(progress, |progress| !progress.is_update_over)
            .unwrap();
    }

    fn wait_for_splash(&self) {
        let shown = self
            .progress
            .lock()
            .unwrap()
            .splash
            .as_ref()
            .map(|(_, at)| *at);
        if let Some(shown) = shown {
            thread::sleep(SPLASH_DURATION.saturating_sub(shown.elapsed()));
        }
    }
}

/// Cherche une mise à jour et installe les fichiers LaTeX pendant que les fenêtres se chargent.
pub fn begin(app: &AppHandle) {
    let handle = app.clone();
    tauri::async_runtime::spawn(async move {
        update::run(&handle).await;
        let startup = handle.state::<Startup>();
        startup.update(|progress| progress.is_update_over = true);
        startup.update_over.notify_all();
    });
    let handle = app.clone();
    thread::spawn(move || install_files(&handle));
    let handle = app.clone();
    thread::spawn(move || {
        thread::sleep(PATIENCE);
        handle.state::<Startup>().wait_for_update();
        show_main_window(&handle);
    });
}

/// Appelée par l'écran d'accueil quand il est dessiné.
#[tauri::command]
pub fn show_splash(window: WebviewWindow, startup: State<'_, Startup>, on_change: Channel<Shown>) {
    let _ = window.show();
    startup.update(|progress| progress.splash = Some((on_change, Instant::now())));
}

/// Appelée par l'interface dès qu'elle est chargée. Attend la fin de l'installation,
/// puis remplace l'écran d'accueil par l'éditeur.
#[tauri::command(async)]
pub fn finish_startup(app: AppHandle, startup: State<'_, Startup>) {
    startup.update(|progress| progress.interface_loaded = true);
    install_files(&app);
    startup.wait_for_update();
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
