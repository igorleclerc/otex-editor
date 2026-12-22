//! Ouverture des liens d'un document dans le navigateur ou le logiciel de courrier du système.

use tauri::AppHandle;
use tauri_plugin_opener::OpenerExt;

/// Un document reçu d'ailleurs ne doit rien pouvoir lancer d'autre qu'une page web ou un courriel.
fn is_allowed(url: &str) -> bool {
    let scheme = url.split(':').next().unwrap_or_default();
    url.contains(':')
        && !url.contains(|c: char| c.is_control() || c.is_whitespace())
        && ["http", "https", "mailto"]
            .iter()
            .any(|allowed| scheme.eq_ignore_ascii_case(allowed))
}

#[tauri::command]
pub async fn open_link(app: AppHandle, url: String) -> Result<(), String> {
    if !is_allowed(&url) {
        return Err("Seuls les liens web et les adresses de courriel peuvent s'ouvrir.".into());
    }
    app.opener()
        .open_url(url, None::<&str>)
        .map_err(|error| error.to_string())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn n_ouvre_que_le_web_et_le_courriel() {
        for url in [
            "https://exemple.fr/a?b=c",
            "HTTP://exemple.fr",
            "mailto:a@exemple.fr",
        ] {
            assert!(is_allowed(url), "{url}");
        }
        for url in [
            "file:///etc/passwd",
            "javascript:alert(1)",
            "ms-settings:",
            "https",
            "calc.exe",
            "https://a b",
        ] {
            assert!(!is_allowed(url), "{url}");
        }
    }
}
