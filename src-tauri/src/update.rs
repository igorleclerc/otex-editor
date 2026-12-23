//! Mise à jour de l'application, pendant l'écran d'accueil.
//!
//! La nouvelle version est téléchargée, sa signature vérifiée, puis elle remplace l'ancienne et
//! l'application redémarre. Au moindre souci, l'éditeur s'ouvre simplement dans sa version actuelle.

use std::{sync::Arc, time::Duration};

use tauri::{AppHandle, Manager, State};
use tauri_plugin_updater::{Update, UpdaterExt};
use tokio::{sync::Notify, time::timeout};

use crate::startup::Startup;

/// Au-delà, le réseau est trop lent : on ne retarde pas l'ouverture de l'éditeur.
const CHECK_PATIENCE: Duration = Duration::from_secs(3);

/// Un téléchargement qui ne reçoit plus rien pendant ce temps est abandonné.
const DOWNLOAD_PATIENCE: Duration = Duration::from_secs(15);

type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;

/// Prévient que l'utilisateur ne veut pas attendre la mise à jour.
#[derive(Default)]
pub struct Skip(Arc<Notify>);

/// Appelée par le bouton « Plus tard » de l'écran d'accueil.
#[tauri::command]
pub fn skip_update(skip: State<'_, Skip>) {
    skip.0.notify_one();
}

/// Installe la dernière version, s'il y en a une, et redémarre. Revient si l'application est à jour,
/// si l'utilisateur ne veut pas attendre ou si la mise à jour échoue.
pub async fn run(app: &AppHandle) {
    let update = match timeout(CHECK_PATIENCE, find(app)).await {
        Ok(Ok(Some(update))) => update,
        Ok(Ok(None)) => return,
        Ok(Err(error)) => return eprintln!("Mise à jour non vérifiée : {error}"),
        Err(_) => return eprintln!("Mise à jour non vérifiée : le réseau est trop lent"),
    };
    let startup = app.state::<Startup>();
    startup.show_update(Some(&update.version));
    if let Err(error) = install(app, &startup, &update).await {
        eprintln!("Mise à jour non installée : {error}");
    }
    startup.show_update(None);
}

async fn find(app: &AppHandle) -> Result<Option<Update>> {
    if !can_update(app) {
        return Ok(None);
    }
    Ok(app.updater()?.check().await?)
}

fn can_update(app: &AppHandle) -> bool {
    let settings = app.config().plugins.0.get("updater");
    let has_source = settings
        .and_then(|settings| settings["endpoints"].as_array())
        .is_some_and(|endpoints| !endpoints.is_empty());
    // macOS lance dans un dossier en lecture seule l'application restée dans son image disque
    // ou dans les téléchargements : elle ne pourrait pas s'y remplacer.
    let is_movable = std::env::current_exe().is_ok_and(|path| {
        !path.starts_with("/Volumes") && !path.to_string_lossy().contains("/AppTranslocation/")
    });
    has_source && is_movable && !cfg!(debug_assertions)
}

async fn install(app: &AppHandle, startup: &Startup, update: &Update) -> Result<()> {
    let skip = app.state::<Skip>().0.clone();
    let received = Notify::new();
    let mut size = 0;
    let download = update.download(
        |chunk, total| {
            size += chunk;
            received.notify_one();
            if let Some(total) = total.filter(|total| *total > 0) {
                startup.show_download(size as f32 / total as f32);
            }
        },
        || {},
    );
    let stalled = async {
        while timeout(DOWNLOAD_PATIENCE, received.notified())
            .await
            .is_ok()
        {}
    };
    let contents = tokio::select! {
        contents = download => contents?,
        () = stalled => return Err("le téléchargement s'est arrêté".into()),
        () = skip.notified() => return Err("remise à plus tard".into()),
    };
    // Sous Windows, l'installateur ferme l'application et la relance lui-même.
    update.install(contents)?;
    app.restart()
}
