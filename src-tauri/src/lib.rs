mod bib_file;
mod bibliography;
mod clipboard;
mod documents;
mod links;
mod lookup;
mod pdf;
mod startup;

use tauri::{Manager, RunEvent};

/// Démarre l'application : une seule fenêtre, décrite dans `tauri.conf.json`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .manage(documents::ChosenPaths::default())
        .manage(startup::Startup::default())
        .setup(|app| {
            let paths = app.path();
            app.manage(pdf::Compiler::new(
                &paths.resource_dir()?,
                &paths.app_cache_dir()?,
            )?);
            startup::begin(app.handle());
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            startup::show_splash,
            startup::finish_startup,
            bib_file::import_sources,
            bibliography::format_references,
            lookup::find_source,
            clipboard::read_clipboard,
            links::open_link,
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
