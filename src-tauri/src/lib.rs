mod documents;
mod pdf;

use tauri::{Manager, RunEvent};

/// Démarre l'application : une seule fenêtre, décrite dans `tauri.conf.json`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .manage(documents::ChosenPaths::default())
        .setup(|app| {
            app.manage(pdf::Compiler::new(app.path().app_cache_dir()?)?);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            documents::open_document,
            documents::save_document,
            pdf::compile_pdf,
            pdf::cancel_pdf,
            pdf::read_pdf,
            pdf::export_pdf
        ])
        .build(tauri::generate_context!())
        .expect("impossible de démarrer OTex Editor")
        .run(|app, event| {
            if let RunEvent::Exit = event {
                app.state::<pdf::Compiler>().shut_down();
            }
        });
}
