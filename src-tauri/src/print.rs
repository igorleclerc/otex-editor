//! Ouvre la fenêtre d'impression du système.
//!
//! Le Mac imprime directement un PDF. Ailleurs, le moteur web imprime les feuilles que l'interface a
//! dessinées dans la page : Windows n'a pas d'outil pour envoyer un PDF à une imprimante.

use tauri::WebviewWindow;

#[cfg(not(target_os = "macos"))]
#[tauri::command]
pub fn print_window(window: WebviewWindow) -> Result<(), String> {
    #[cfg(windows)]
    {
        let fallback = window.clone();
        window
            .with_webview(move |webview| {
                // La fenêtre de Windows demande une version récente de WebView2. Sinon, celle d'Edge.
                if unsafe { show_system_dialog(&webview.controller()) }.is_err() {
                    let _ = fallback.print();
                }
            })
            .map_err(|error| error.to_string())
    }
    #[cfg(not(windows))]
    window.print().map_err(|error| error.to_string())
}

#[cfg(windows)]
unsafe fn show_system_dialog(
    controller: &webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2Controller,
) -> windows::core::Result<()> {
    use webview2_com::Microsoft::Web::WebView2::Win32::{
        ICoreWebView2_16, COREWEBVIEW2_PRINT_DIALOG_KIND_SYSTEM,
    };
    use windows::core::Interface;

    controller
        .CoreWebView2()?
        .cast::<ICoreWebView2_16>()?
        .ShowPrintUI(COREWEBVIEW2_PRINT_DIALOG_KIND_SYSTEM)
}

/// Imprime le PDF reçu. L'en-tête `title` donne le nom du document, encodé comme dans une adresse.
#[cfg(target_os = "macos")]
#[tauri::command]
pub async fn print_pdf(
    window: WebviewWindow,
    request: tauri::ipc::Request<'_>,
) -> Result<(), String> {
    let tauri::ipc::InvokeBody::Raw(pdf) = request.body() else {
        return Err("Le PDF à imprimer est illisible.".into());
    };
    let pdf = pdf.clone();
    let title = request
        .headers()
        .get("title")
        .and_then(|title| title.to_str().ok())
        .unwrap_or_default()
        .to_owned();
    let (answer, result) = tokio::sync::oneshot::channel();
    window
        .with_webview(move |webview| {
            let _ = answer.send(unsafe { show_mac_dialog(webview.ns_window(), &pdf, &title) });
        })
        .map_err(|error| error.to_string())?;
    result.await.map_err(|error| error.to_string())?
}

/// À appeler sur le fil principal, avec une fenêtre `NSWindow` ouverte.
#[cfg(target_os = "macos")]
unsafe fn show_mac_dialog(
    window: *mut std::ffi::c_void,
    pdf: &[u8],
    title: &str,
) -> Result<(), String> {
    use objc2::{AllocAnyThread, MainThreadMarker};
    use objc2_app_kit::{NSPrintInfo, NSWindow};
    use objc2_foundation::{NSCopying, NSData, NSString};
    use objc2_pdf_kit::{PDFDisplayBox, PDFDocument, PDFPrintScalingMode};

    const UNREADABLE: &str = "Le PDF à imprimer est illisible.";
    let thread = MainThreadMarker::new().ok_or("Hors du fil principal.")?;
    let window = window.cast::<NSWindow>().as_ref().ok_or(UNREADABLE)?;
    let document = PDFDocument::initWithData(PDFDocument::alloc(), &NSData::with_bytes(pdf))
        .ok_or(UNREADABLE)?;
    let page = document.pageAtIndex(0).ok_or(UNREADABLE)?;

    // Une copie : ces réglages ne valent que pour ce document.
    let info = NSPrintInfo::sharedPrintInfo().copy();
    info.setPaperSize(page.boundsForBox(PDFDisplayBox::MediaBox).size);
    // Les marges sont déjà dans les pages.
    info.setTopMargin(0.0);
    info.setBottomMargin(0.0);
    info.setLeftMargin(0.0);
    info.setRightMargin(0.0);
    let operation = document
        .printOperationForPrintInfo_scalingMode_autoRotate(
            Some(&info),
            PDFPrintScalingMode::PageScaleDownToFit,
            true,
            thread,
        )
        .ok_or(UNREADABLE)?;
    operation.setJobTitle(Some(&NSString::from_str(title)));
    operation.runOperationModalForWindow_delegate_didRunSelector_contextInfo(
        window,
        None,
        None,
        std::ptr::null_mut(),
    );
    Ok(())
}
