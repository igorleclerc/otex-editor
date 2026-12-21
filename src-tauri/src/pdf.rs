//! Production du PDF avec Tectonic, un programme livré à côté de l'application.
//!
//! L'interface envoie le LaTeX du document ; la compilation se fait dans un dossier temporaire.
//! Au premier lancement, Tectonic télécharge les fichiers LaTeX dont il a besoin et les garde.

use std::{
    env, fs,
    io::{self, BufRead, BufReader, Read},
    path::{Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    thread,
};

use serde::Serialize;
use tauri::{
    ipc::{Channel, Response},
    State, WebviewWindow,
};
use tempfile::TempDir;

use crate::documents::{choose_destination, describe, write_atomically, Format};

const PDF: Format = Format {
    title: "Exporter en PDF",
    name: "Document PDF",
    extension: "pdf",
};

pub struct Compiler {
    cache: PathBuf,
    work: TempDir,
    /// Une seule compilation à la fois : elles partagent le même dossier.
    turn: Mutex<()>,
    running: Mutex<Option<Child>>,
    cancelled: AtomicBool,
}

#[derive(Serialize)]
pub struct Compiled {
    /// Caractères du document que sa police ne contient pas : ils manquent dans le PDF.
    missing: Vec<String>,
}

impl Compiler {
    pub fn new(cache: PathBuf) -> io::Result<Self> {
        Ok(Self {
            cache: cache.join("tectonic"),
            work: tempfile::Builder::new().prefix("otex-").tempdir()?,
            turn: Mutex::default(),
            running: Mutex::default(),
            cancelled: AtomicBool::default(),
        })
    }

    fn pdf(&self) -> PathBuf {
        self.work.path().join("document.pdf")
    }

    fn compile(
        &self,
        program: &Path,
        latex: &str,
        mut on_download: impl FnMut(u32),
    ) -> Result<Compiled, String> {
        let _turn = self.turn.lock().unwrap();
        self.cancelled.store(false, Ordering::SeqCst);
        fs::write(self.work.path().join("document.tex"), latex).map_err(describe)?;
        fs::create_dir_all(&self.cache).map_err(describe)?;

        let mut command = Command::new(program);
        command
            .args(["-X", "compile", "--untrusted", "document.tex"])
            .current_dir(self.work.path())
            .env("TECTONIC_CACHE_DIR", &self.cache)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        hide_console(&mut command);
        let mut child = command
            .spawn()
            .map_err(|error| format!("Le moteur PDF n'a pas pu démarrer : {error}"))?;
        let stdout = child.stdout.take().expect("sortie redirigée");
        let mut stderr = child.stderr.take().expect("erreurs redirigées");
        *self.running.lock().unwrap() = Some(child);

        // Les deux sorties sont lues en même temps, sinon Tectonic se bloquerait sur la plus remplie.
        let errors = thread::spawn(move || {
            let mut bytes = Vec::new();
            let _ = stderr.read_to_end(&mut bytes);
            String::from_utf8_lossy(&bytes).into_owned()
        });
        let mut log = String::new();
        let mut downloads = 0;
        for line in BufReader::new(stdout).split(b'\n') {
            let Ok(line) = line else { break };
            let line = String::from_utf8_lossy(&line);
            if line.starts_with("note: downloading ") {
                downloads += 1;
                on_download(downloads);
            }
            log.push_str(&line);
            log.push('\n');
        }
        log.push_str(&errors.join().unwrap_or_default());

        let child = self.running.lock().unwrap().take();
        let status = child
            .expect("compilation en cours")
            .wait()
            .map_err(describe)?;
        if self.cancelled.load(Ordering::SeqCst) {
            Err("La génération du PDF a été annulée.".into())
        } else if status.success() {
            Ok(Compiled {
                missing: missing_characters(&log),
            })
        } else {
            Err(explain(&log))
        }
    }

    fn cancel(&self) {
        if let Some(child) = self.running.lock().unwrap().as_mut() {
            self.cancelled.store(true, Ordering::SeqCst);
            let _ = child.kill();
        }
    }

    /// À la fermeture de l'application : rien ne doit rester derrière elle.
    pub fn shut_down(&self) {
        self.cancel();
        let _ = fs::remove_dir_all(self.work.path());
    }
}

/// Compile le document. `on_download` reçoit le nombre de fichiers LaTeX déjà téléchargés.
#[tauri::command(async)]
pub fn compile_pdf(
    compiler: State<'_, Compiler>,
    latex: String,
    on_download: Channel<u32>,
) -> Result<Compiled, String> {
    compiler.compile(&tectonic().map_err(describe)?, &latex, |count| {
        let _ = on_download.send(count);
    })
}

#[tauri::command]
pub fn cancel_pdf(compiler: State<'_, Compiler>) {
    compiler.cancel();
}

/// Renvoie le dernier PDF compilé.
#[tauri::command(async)]
pub fn read_pdf(compiler: State<'_, Compiler>) -> Result<Response, String> {
    fs::read(compiler.pdf())
        .map(Response::new)
        .map_err(describe)
}

/// Copie le dernier PDF compilé là où l'utilisateur le demande.
/// Renvoie le nom du fichier, ou `None` si l'utilisateur annule.
#[tauri::command(async)]
pub fn export_pdf(
    window: WebviewWindow,
    compiler: State<'_, Compiler>,
    suggested_name: String,
) -> Result<Option<String>, String> {
    // Lu avant la question : une autre compilation peut commencer pendant le choix du dossier.
    let contents = fs::read(compiler.pdf()).map_err(describe)?;
    let Some(path) = choose_destination(&window, &suggested_name, &PDF)? else {
        return Ok(None);
    };
    write_atomically(&path, &contents).map_err(|error| match error.kind() {
        // Sous Windows, un lecteur de PDF empêche de remplacer le fichier qu'il affiche.
        io::ErrorKind::PermissionDenied => {
            "L'accès à ce fichier est refusé. S'il est ouvert dans un lecteur de PDF, fermez-le puis réessayez.".into()
        }
        _ => describe(error),
    })?;
    let name = path.file_name().unwrap_or_default();
    Ok(Some(name.to_string_lossy().into_owned()))
}

/// Tauri place le moteur à côté de l'exécutable, en développement comme une fois installé.
fn tectonic() -> io::Result<PathBuf> {
    let name = format!("otex-tectonic{}", env::consts::EXE_SUFFIX);
    Ok(env::current_exe()?.with_file_name(name))
}

/// Sans cela, une fenêtre noire apparaîtrait à chaque compilation sous Windows.
#[cfg(windows)]
fn hide_console(command: &mut Command) {
    use std::os::windows::process::CommandExt;
    const CREATE_NO_WINDOW: u32 = 0x0800_0000;
    command.creation_flags(CREATE_NO_WINDOW);
}

#[cfg(not(windows))]
fn hide_console(_command: &mut Command) {}

fn missing_characters(log: &str) -> Vec<String> {
    let mut missing: Vec<String> = Vec::new();
    for line in log.lines() {
        let character = line
            .split_once("could not represent character \"")
            .and_then(|(_, rest)| rest.split_once("\" (0x"));
        if let Some((character, _)) = character {
            if !missing.iter().any(|known| known == character) {
                missing.push(character.to_owned());
            }
        }
    }
    missing
}

/// Traduit l'échec de Tectonic en une phrase utile à quelqu'un qui ne connaît pas LaTeX.
fn explain(log: &str) -> String {
    const NETWORK: [&str; 3] = [
        "couldn't get it from the internet",
        "error sending request",
        "error decoding response body",
    ];
    if NETWORK.iter().any(|sign| log.contains(sign)) {
        return "Le moteur PDF doit télécharger des fichiers LaTeX et n'y arrive pas. \
                Vérifiez votre connexion à Internet, puis réessayez."
            .into();
    }
    let cause = log
        .lines()
        .find_map(|line| line.strip_prefix("! "))
        .or_else(|| log.lines().find_map(|line| line.strip_prefix("error: ")))
        .unwrap_or("le moteur s'est arrêté sans explication");
    format!("Le moteur PDF s'est arrêté : {cause}")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn explique_une_panne_de_reseau() {
        let log = "thread 'main' panicked\nthis bundle isn't cached, and we couldn't get it from the internet. Error: …";
        assert!(explain(log).contains("connexion à Internet"));
    }

    #[test]
    fn donne_la_premiere_erreur_latex() {
        let log = "(ts1cmr.fd)\n! Undefined control sequence.\nl.1 \\foo\nerror: halted";
        assert_eq!(
            explain(log),
            "Le moteur PDF s'est arrêté : Undefined control sequence."
        );
    }

    #[test]
    fn liste_une_fois_chaque_caractere_absent() {
        let line = "warning: could not represent character \"日\" (0x65e5) in font \"x\"\n";
        let log = format!("{line}{line}{}", line.replace('日', "\""));
        assert_eq!(missing_characters(&log), ["日", "\""]);
    }

    /// Un faux moteur suffit pour vérifier le lancement, le suivi et l'annulation.
    #[cfg(unix)]
    mod avec_un_faux_moteur {
        use super::*;
        use std::{os::unix::fs::PermissionsExt, time::Duration};

        fn engine(folder: &Path, script: &str) -> PathBuf {
            let path = folder.join("moteur");
            fs::write(&path, format!("#!/bin/sh\n{script}\n")).unwrap();
            fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
            path
        }

        #[test]
        fn suit_les_telechargements_et_produit_le_pdf() {
            let folder = tempfile::tempdir().unwrap();
            let compiler = Compiler::new(folder.path().join("cache")).unwrap();
            let program = engine(
                folder.path(),
                "echo 'note: downloading a.sty'; echo 'note: downloading b.sty'; cp document.tex document.pdf",
            );
            let mut counts = Vec::new();
            let result = compiler.compile(&program, "contenu", |count| counts.push(count));
            assert!(result.unwrap().missing.is_empty());
            assert_eq!(counts, [1, 2]);
            assert_eq!(fs::read(compiler.pdf()).unwrap(), b"contenu");
        }

        #[test]
        fn s_arrete_quand_on_annule() {
            let folder = tempfile::tempdir().unwrap();
            let compiler = Compiler::new(folder.path().join("cache")).unwrap();
            let program = engine(folder.path(), "exec sleep 20");
            thread::scope(|scope| {
                let compiling = scope.spawn(|| compiler.compile(&program, "", |_| ()));
                while compiler.running.lock().unwrap().is_none() {
                    thread::sleep(Duration::from_millis(5));
                }
                compiler.cancel();
                let error = compiling.join().unwrap().err().unwrap();
                assert!(error.contains("annulée"), "{error}");
            });
        }
    }
}
