/// Démarre l'application : une seule fenêtre, décrite dans `tauri.conf.json`.
#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .run(tauri::generate_context!())
        .expect("impossible de démarrer OTex Editor");
}
