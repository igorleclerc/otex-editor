mod bib_file;
mod bibliography;
mod clipboard;
mod documents;
mod lang;
mod links;
mod lookup;
#[cfg(target_os = "macos")]
mod mac_menu;
mod pdf;
mod print;
mod recent;
mod recovery;
mod spelling;
mod startup;
mod templates;
mod tex_files;
mod update;

use tauri::{Manager, RunEvent};

/// Démarre l'application : une seule fenêtre, décrite dans `tauri.conf.json`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default();
    #[cfg(target_os = "macos")]
    let builder = builder
        .menu(mac_menu::build)
        .on_menu_event(mac_menu::on_event);
    builder
        .plugin(tauri_plugin_dialog::init())
        .plugin(
            tauri_plugin_opener::Builder::new()
                .open_js_links_on_click(false)
                .build(),
        )
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(documents::ChosenPaths::default())
        .manage(documents::RequestedPath::default())
        .manage(recent::Recent::default())
        .manage(recovery::Recoveries::default())
        .manage(spelling::Personal::default())
        .manage(startup::Startup::default())
        .manage(update::Skip::default())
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
            lang::set_language,
            startup::show_splash,
            startup::finish_startup,
            update::skip_update,
            bib_file::import_sources,
            bibliography::format_references,
            lookup::find_source,
            clipboard::read_clipboard,
            links::open_link,
            documents::open_document,
            documents::open_requested_document,
            documents::choose_document_path,
            documents::save_document,
            tex_files::read_tex_files,
            tex_files::read_tex_parts,
            tex_files::read_tex_image,
            recent::list_recent,
            recent::note_recent,
            recent::forget_recent,
            recent::open_recent,
            recovery::keep_recovery,
            recovery::list_recoveries,
            recovery::open_recovery,
            recovery::drop_recovery,
            templates::list_templates,
            templates::save_template,
            templates::open_template,
            templates::copy_template,
            templates::update_template,
            templates::delete_template,
            spelling::check_words,
            spelling::suggest_words,
            spelling::list_words,
            spelling::learn_word,
            spelling::forget_word,
            pdf::compile_pdf,
            pdf::draw_latex,
            pdf::cancel_pdf,
            pdf::read_pdf,
            pdf::export_pdf,
            #[cfg(target_os = "macos")]
            print::print_pdf,
            #[cfg(not(target_os = "macos"))]
            print::print_window
        ])
        .build(tauri::generate_context!())
        .expect("impossible de démarrer OTex Editor")
        .run(|app, event| match event {
            RunEvent::Exit => app.state::<pdf::Compiler>().shut_down(),
            #[cfg(target_os = "macos")]
            RunEvent::Opened { urls } => {
                let paths = urls.iter().filter_map(|url| url.to_file_path().ok());
                documents::request(app, paths);
            }
            _ => {}
        });
}
