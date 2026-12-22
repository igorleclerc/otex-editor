//! Lecture du presse-papiers pour le bouton « Coller ».
//!
//! Le navigateur intégré n'y donne pas accès sans demander la permission à chaque fois. Le
//! raccourci clavier, lui, passe directement par la page.

use arboard::{Clipboard, Error, ImageData};
use base64::{engine::general_purpose::STANDARD, Engine};
use serde::Serialize;

#[derive(Default, Serialize)]
pub struct Contents {
    html: Option<String>,
    text: Option<String>,
    /// Une image PNG, en base64, quand il n'y a pas de texte.
    image: Option<String>,
}

#[tauri::command]
pub async fn read_clipboard() -> Result<Contents, String> {
    let mut clipboard = Clipboard::new().map_err(describe)?;
    let contents = Contents {
        html: optional(clipboard.get().html())?,
        text: optional(clipboard.get().text())?,
        image: None,
    };
    // Word et Excel joignent une image du texte copié : c'est le texte qu'on veut.
    if contents.html.is_some() || contents.text.is_some() {
        return Ok(contents);
    }
    let image = optional(clipboard.get().image())?;
    Ok(Contents {
        image: image.map(|image| to_png(&image)).transpose()?,
        ..contents
    })
}

fn optional<T>(content: Result<T, Error>) -> Result<Option<T>, String> {
    match content {
        Ok(content) => Ok(Some(content)),
        Err(Error::ContentNotAvailable | Error::ConversionFailure) => Ok(None),
        Err(error) => Err(describe(error)),
    }
}

fn describe(error: Error) -> String {
    match error {
        Error::ClipboardOccupied => {
            "Un autre logiciel utilise le presse-papiers. Réessayez dans un instant.".into()
        }
        _ => "Le presse-papiers n'est pas accessible. Essayez Ctrl+V.".into(),
    }
}

fn to_png(image: &ImageData) -> Result<String, String> {
    let describe = |error: png::EncodingError| error.to_string();
    let mut file = Vec::new();
    let mut encoder = png::Encoder::new(&mut file, image.width as u32, image.height as u32);
    encoder.set_color(png::ColorType::Rgba);
    let mut writer = encoder.write_header().map_err(describe)?;
    writer.write_image_data(&image.bytes).map_err(describe)?;
    writer.finish().map_err(describe)?;
    Ok(STANDARD.encode(file))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn convertit_une_image_en_png() {
        let image = ImageData {
            width: 2,
            height: 1,
            bytes: vec![255, 0, 0, 255, 0, 0, 255, 255].into(),
        };
        let file = STANDARD.decode(to_png(&image).unwrap()).unwrap();
        let info = png::Decoder::new(std::io::Cursor::new(file))
            .read_info()
            .unwrap();
        assert_eq!(info.info().size(), (2, 1));
    }
}
