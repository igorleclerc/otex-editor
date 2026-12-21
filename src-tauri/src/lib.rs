mod documents;

/// Démarre l'application : une seule fenêtre, décrite dans `tauri.conf.json`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(documents::ChosenPaths::default())
        .invoke_handler(tauri::generate_handler![
            documents::open_document,
            documents::save_document
        ])
        .run(tauri::generate_context!())
        .expect("impossible de démarrer OTex Editor");
}
