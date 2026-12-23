//! Production du PDF avec Tectonic, un programme livré à côté de l'application.
//!
//! L'interface envoie le LaTeX du document ; la compilation se fait dans un dossier temporaire.
//! Les fichiers LaTeX utiles sont livrés avec l'application et installés au premier lancement.
//! S'il en manque un, Tectonic le télécharge et le garde.

use std::{
    env,
    ffi::OsString,
    fs::{self, File},
    io::{self, BufRead, BufReader, Read},
    path::{Component, Path, PathBuf},
    process::{Child, Command, Stdio},
    sync::{
        atomic::{AtomicBool, Ordering},
        Mutex,
    },
    thread,
};

use base64::{prelude::BASE64_STANDARD, Engine};
use flate2::read::GzDecoder;
use serde::{Deserialize, Serialize};
use tauri::{
    ipc::{Channel, Response},
    State, WebviewWindow,
};
use tempfile::TempDir;

use crate::bib_file;
use crate::documents::{
    choose_destination, describe, is_new_image, write_atomically, ChosenPaths, Format,
};
use crate::lang::tr;

const PDF: Format = Format {
    title: ("Exporter en PDF", "Export as PDF"),
    name: ("Document PDF", "PDF document"),
    extension: "pdf",
};

/// Présent dans le dossier des fichiers LaTeX quand ils y sont tous.
const INSTALLED: &str = "installed";

pub struct Compiler {
    /// Archive des fichiers LaTeX livrée avec l'application.
    archive: PathBuf,
    /// Dossier où Tectonic lit ces fichiers. Son nom change avec leur version.
    cache: PathBuf,
    work: TempDir,
    /// Une seule compilation à la fois : elles partagent le même dossier.
    turn: Mutex<()>,
    running: Mutex<Option<Child>>,
    cancelled: AtomicBool,
}

/// Une image citée par le document.
#[derive(Deserialize)]
pub struct Image {
    name: String,
    /// Contenu du fichier, en base64.
    data: String,
}

/// Ce qu'il faut compiler.
#[derive(Default)]
struct Job<'a> {
    latex: &'a str,
    images: &'a [Image],
    /// Le dossier du fichier `.tex`, si le document en est un.
    folder: Option<&'a Path>,
    /// Les fichiers `.bib` du document, d'après ce dossier.
    bibliographies: &'a [String],
    /// Des dessins pour l'écran, et non le PDF du document.
    is_sketch: bool,
}

#[derive(Serialize)]
pub struct Compiled {
    /// Caractères du document que sa police ne contient pas : ils manquent dans le PDF.
    missing: Vec<String>,
}

impl Compiler {
    pub fn new(resources: &Path, caches: &Path) -> io::Result<Self> {
        // Sans version lisible, l'archive l'est sans doute aussi peu : Tectonic téléchargera.
        let version = fs::read_to_string(resources.join("latex-files.id")).unwrap_or_default();
        Ok(Self {
            archive: resources.join("latex-files.tar.gz"),
            cache: caches.join(format!("tectonic-{}", version.trim())),
            work: tempfile::Builder::new().prefix("otex-").tempdir()?,
            turn: Mutex::default(),
            running: Mutex::default(),
            cancelled: AtomicBool::default(),
        })
    }

    fn pdf(&self) -> PathBuf {
        self.work.path().join("document.pdf")
    }

    fn sketch(&self) -> PathBuf {
        self.work.path().join("sketch.pdf")
    }

    /// Installe les fichiers LaTeX livrés avec l'application, si ce n'est pas déjà fait.
    /// `on_progress` reçoit la part de l'archive déjà lue, de 0 à 1.
    pub fn install_files(&self, on_progress: impl FnMut(f32)) -> io::Result<()> {
        let _turn = self.turn.lock().unwrap();
        if self.is_ready() {
            return Ok(());
        }
        // Préparés à part puis renommés : une installation interrompue ne laisse rien à moitié fait.
        let temporary = self.cache.with_extension("new");
        remove_if_present(&temporary)?;
        fs::create_dir_all(&temporary)?;
        let archive = File::open(&self.archive)?;
        let archive = Tracked {
            total: archive.metadata()?.len(),
            inner: archive,
            read: 0,
            on_progress,
        };
        let archive = BufReader::with_capacity(1 << 17, archive);
        tar::Archive::new(GzDecoder::new(archive)).unpack(&temporary)?;
        self.keep_downloads(&temporary);
        File::create(temporary.join(INSTALLED))?;
        remove_if_present(&self.cache)?;
        fs::rename(&temporary, &self.cache)?;
        self.remove_older_files();
        Ok(())
    }

    /// Vrai si un PDF peut se produire sans connexion.
    fn is_ready(&self) -> bool {
        self.cache.join(INSTALLED).exists()
    }

    /// Les fichiers LaTeX laissés par d'autres versions de l'application.
    fn older_caches(&self) -> Vec<PathBuf> {
        let siblings = self
            .cache
            .parent()
            .and_then(|parent| fs::read_dir(parent).ok());
        siblings
            .into_iter()
            .flatten()
            .flatten()
            .filter(|sibling| {
                sibling
                    .file_name()
                    .to_string_lossy()
                    .starts_with("tectonic")
            })
            .map(|sibling| sibling.path())
            .filter(|path| *path != self.cache)
            .collect()
    }

    /// Reprend les extensions que les documents de l'utilisateur ont fait télécharger : sans elles, chaque
    /// mise à jour les redemanderait, et ses schémas mettraient longtemps à revenir.
    /// Le nom d'un dossier est l'empreinte de sa distribution LaTeX : son contenu ne change jamais.
    fn keep_downloads(&self, target: &Path) {
        let distributions = fs::read_dir(target.join("bundles/data"));
        for distribution in distributions.into_iter().flatten().flatten() {
            if !distribution.path().is_dir() {
                continue;
            }
            for older in self.older_caches() {
                let older = older.join("bundles/data").join(distribution.file_name());
                if older.starts_with(target) {
                    continue;
                }
                for file in fs::read_dir(older).into_iter().flatten().flatten() {
                    let copy = distribution.path().join(file.file_name());
                    // Un fichier manqué sera téléchargé.
                    if !copy.exists() && fs::hard_link(file.path(), &copy).is_err() {
                        let _ = fs::copy(file.path(), &copy);
                    }
                }
            }
        }
    }

    fn remove_older_files(&self) {
        for older in self.older_caches() {
            let _ = fs::remove_dir_all(older);
        }
    }

    fn write_images(&self, images: &[Image]) -> Result<(), String> {
        for image in images {
            if !is_image_name(&image.name) && !is_new_image(&image.name) {
                return Err("Le nom d'une image est incorrect.".into());
            }
            let contents = BASE64_STANDARD
                .decode(&image.data)
                .map_err(|_| "Une image du document est abîmée.")?;
            let path = self.work.path().join(&image.name);
            fs::create_dir_all(path.parent().expect("dossier de travail")).map_err(describe)?;
            fs::write(path, contents).map_err(describe)?;
        }
        Ok(())
    }

    /// BibTeX coupe les lettres accentuées en deux quand il abrège un prénom. Sur une copie, celles
    /// qui commencent un mot sont écrites comme il les comprend. Renvoie ces copies, à supprimer ensuite.
    fn copy_bibliographies(&self, folder: &Path, names: &[String]) -> Vec<PathBuf> {
        let mut copies = Vec::new();
        for name in names {
            let mut name = PathBuf::from(name);
            if name.extension().is_none_or(|extension| extension != "bib") {
                name.as_mut_os_string().push(".bib");
            }
            let is_inside = name
                .components()
                .all(|part| matches!(part, Component::Normal(_)));
            // Sans copie, Tectonic lira le fichier d'origine.
            if let (true, Ok(contents)) = (is_inside, fs::read(folder.join(&name))) {
                let copy = self.work.path().join(&name);
                let _ = copy.parent().map(fs::create_dir_all);
                if fs::write(&copy, protect_initials(&bib_file::decode(contents))).is_ok() {
                    copies.push(copy);
                }
            }
        }
        copies
    }

    /// Les notes que LaTeX se laisse d'une compilation à l'autre lui évitent une seconde passe,
    /// mais celles d'une compilation ratée feraient échouer la suivante.
    fn forget_notes(&self) {
        for extension in ["aux", "out", "toc", "lof", "lot", "bbl"] {
            let _ = fs::remove_file(self.pdf().with_extension(extension));
        }
    }

    fn compile(
        &self,
        program: &Path,
        job: Job,
        mut on_download: impl FnMut(u32),
    ) -> Result<Compiled, String> {
        let _turn = self.turn.lock().unwrap();
        self.cancelled.store(false, Ordering::SeqCst);
        let main = if job.is_sketch {
            "sketch.tex"
        } else {
            "document.tex"
        };
        fs::write(self.work.path().join(main), job.latex).map_err(describe)?;
        self.write_images(job.images)?;
        let bibliographies = job.folder.map_or(Vec::new(), |folder| {
            self.copy_bibliographies(folder, job.bibliographies)
        });
        if job.folder.is_some() && !job.is_sketch {
            // Les extensions d'un fichier `.tex` laissent des notes que l'autre document ne comprend pas.
            self.forget_notes();
        }
        fs::create_dir_all(&self.cache).map_err(describe)?;

        let mut command = Command::new(program);
        command
            .args(["-X", "compile", "--keep-intermediates", main])
            // Un dessin raté ne doit pas priver des autres.
            .args(job.is_sketch.then_some("-Zcontinue-on-errors"))
            .arg(match job.folder {
                // Les images, les chapitres et la bibliographie sont restés à côté du fichier `.tex`.
                // Cette option exclut `--untrusted` : l'interface a demandé si l'auteur est de confiance.
                // Les commandes du système restent interdites, sauf option contraire.
                Some(folder) => search_path(folder),
                None => "--untrusted".into(),
            })
            .current_dir(self.work.path())
            .env("TECTONIC_CACHE_DIR", &self.cache)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        hide_console(&mut command);
        let mut child = command.spawn().map_err(|error| {
            tr(
                format!("Le moteur PDF n'a pas pu démarrer : {error}"),
                format!("The PDF engine could not start: {error}"),
            )
        })?;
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
        for copy in bibliographies {
            let _ = fs::remove_file(copy);
        }
        if !status.success() {
            self.forget_notes();
        }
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

/// Un fichier qui signale l'avancement de sa lecture.
struct Tracked<F> {
    inner: File,
    read: u64,
    total: u64,
    on_progress: F,
}

impl<F: FnMut(f32)> Read for Tracked<F> {
    fn read(&mut self, buffer: &mut [u8]) -> io::Result<usize> {
        let count = self.inner.read(buffer)?;
        self.read += count as u64;
        (self.on_progress)(self.read as f32 / self.total as f32);
        Ok(count)
    }
}

/// N'accepte que « image-1.png » : une image ne doit pas pouvoir s'écrire ailleurs.
fn is_image_name(name: &str) -> bool {
    name.strip_prefix("image-")
        .and_then(|rest| rest.split_once('.'))
        .is_some_and(|(number, extension)| {
            number.parse::<u32>().is_ok() && matches!(extension, "png" | "jpg")
        })
}

fn protect_initials(contents: &str) -> String {
    /// Chaque lettre, suivie de l'accent et de la lettre de base.
    const LETTERS: &str =
        "À`AÁ'AÂ^AÄ\"AÃ~AÉ'EÈ`EÊ^EË\"EÎ^IÏ\"IÍ'IÌ`IÔ^OÖ\"OÓ'OÒ`OÕ~OÙ`UÚ'UÛ^UÜ\"UÝ'YÑ~N";
    let letters: Vec<char> = LETTERS.chars().collect();
    let mut result = String::with_capacity(contents.len());
    let mut starts_word = true;
    for character in contents.chars() {
        let known = letters
            .chunks_exact(3)
            .find(|known| starts_word && known[0] == character);
        match (known, character) {
            (Some(known), _) => {
                result.push_str("{\\");
                result.extend(&known[1..]);
                result.push('}');
            }
            (_, 'Œ') if starts_word => result.push_str("{\\OE}"),
            (_, 'Ç') if starts_word => result.push_str("{\\c C}"),
            _ => result.push(character),
        }
        starts_word = character.is_whitespace() || "{\"-,".contains(character);
    }
    result
}

fn search_path(folder: &Path) -> OsString {
    let mut option = OsString::from("-Zsearch-path=");
    option.push(folder);
    option
}

fn remove_if_present(folder: &Path) -> io::Result<()> {
    match fs::remove_dir_all(folder) {
        Err(error) if error.kind() != io::ErrorKind::NotFound => Err(error),
        _ => Ok(()),
    }
}

/// Compile le document. `on_download` reçoit le nombre de fichiers LaTeX téléchargés.
#[tauri::command(async)]
pub fn compile_pdf(
    compiler: State<'_, Compiler>,
    chosen: State<'_, ChosenPaths>,
    latex: String,
    images: Vec<Image>,
    bibliographies: Vec<String>,
    tex_file: Option<PathBuf>,
    on_download: Channel<u32>,
) -> Result<Compiled, String> {
    if tex_file.as_ref().is_some_and(|path| !chosen.contains(path)) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    let folder = tex_file.as_deref().and_then(Path::parent);
    compiler.compile(
        &tectonic().map_err(describe)?,
        Job {
            latex: &latex,
            images: &images,
            folder,
            bibliographies: &bibliographies,
            is_sketch: false,
        },
        |count| {
            let _ = on_download.send(count);
        },
    )
}

/// Dessine des blocs LaTeX d'un fichier `.tex`, un par page, et renvoie le PDF.
#[tauri::command(async)]
pub fn draw_latex(
    compiler: State<'_, Compiler>,
    chosen: State<'_, ChosenPaths>,
    latex: String,
    tex_file: Option<PathBuf>,
) -> Result<Response, String> {
    if tex_file.as_ref().is_some_and(|path| !chosen.contains(path)) {
        return Err("Ce fichier n'a pas été choisi dans l'application.".into());
    }
    let job = Job {
        latex: &latex,
        folder: tex_file.as_deref().and_then(Path::parent),
        is_sketch: true,
        ..Job::default()
    };
    compiler.compile(&tectonic().map_err(describe)?, job, |_| ())?;
    fs::read(compiler.sketch())
        .map(Response::new)
        .map_err(describe)
}

#[tauri::command]
pub fn is_latex_ready(compiler: State<'_, Compiler>) -> bool {
    compiler.is_ready()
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
            // Une espace de largeur nulle ne manque à personne.
            if character != "\u{200b}" && !missing.iter().any(|known| known == character) {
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
        return tr(
            "Le moteur PDF doit télécharger des fichiers LaTeX et n'y arrive pas. \
             Vérifiez votre connexion à Internet, puis réessayez.",
            "The PDF engine needs to download LaTeX files and cannot. \
             Check your internet connection, then try again.",
        )
        .into();
    }
    if let Some((_, rest)) = log.split_once("! Undefined control sequence.\n") {
        // LaTeX coupe la ligne juste après la commande qu'il ne connaît pas.
        let place = rest.lines().find_map(|line| line.strip_prefix("l."));
        if let Some((line, read)) = place.and_then(|place| place.split_once(' ')) {
            if let Some(name) = read.rfind('\\').map(|start| read[start..].trim_end()) {
                return tr(
                    format!("LaTeX ne connaît pas la commande « {name} », à la ligne {line} du fichier. Il manque peut-être une extension."),
                    format!("LaTeX does not know the command “{name}”, on line {line} of the file. A package may be missing."),
                );
            }
        }
    }
    let cause = log
        .lines()
        .find_map(|line| line.strip_prefix("! "))
        .or_else(|| log.lines().find_map(|line| line.strip_prefix("error: ")))
        .unwrap_or(tr(
            "le moteur s'est arrêté sans explication",
            "the engine gave no explanation",
        ));
    tr(
        format!("Le moteur PDF s'est arrêté : {cause}"),
        format!("The PDF engine stopped: {cause}"),
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn protege_les_initiales_accentuees() {
        assert_eq!(
            protect_initials("author = {Lefèvre, Élodie and Œuvrard, Ève-Émile}, x = {TÉ}"),
            r"author = {Lefèvre, {\'E}lodie and {\OE}uvrard, {\`E}ve-{\'E}mile}, x = {TÉ}"
        );
    }

    #[test]
    fn explique_une_panne_de_reseau() {
        let log = "thread 'main' panicked\nthis bundle isn't cached, and we couldn't get it from the internet. Error: …";
        assert!(explain(log).contains("connexion à Internet"));
    }

    #[test]
    fn refuse_une_image_hors_du_dossier() {
        assert!(is_image_name("image-12.jpg"));
        for name in [
            "../image-1.png",
            "image-1.tex",
            "image-/a.png",
            "image-1.png/..",
        ] {
            assert!(!is_image_name(name), "{name}");
        }
    }

    #[test]
    fn donne_la_premiere_erreur_latex() {
        let log =
            "(ts1cmr.fd)\n! Undefined control sequence.\nl.3 a \\foo\n       b\nerror: halted";
        assert!(
            explain(log).starts_with("LaTeX ne connaît pas la commande « \\foo », à la ligne 3")
        );
        assert_eq!(
            explain("! Missing $ inserted.\nl.3 a"),
            "Le moteur PDF s'est arrêté : Missing $ inserted."
        );
    }

    #[test]
    fn liste_une_fois_chaque_caractere_absent() {
        let line = "warning: could not represent character \"日\" (0x65e5) in font \"x\"\n";
        let log = format!("{line}{line}{}", line.replace('日', "\""));
        assert_eq!(missing_characters(&log), ["日", "\""]);
    }

    fn write_archive(folder: &Path, version: &str) {
        let file = File::create(folder.join("latex-files.tar.gz")).unwrap();
        let encoder = flate2::write::GzEncoder::new(file, flate2::Compression::fast());
        let mut archive = tar::Builder::new(encoder);
        let mut header = tar::Header::new_gnu();
        header.set_size(1);
        header.set_mode(0o644);
        archive
            .append_data(&mut header, "bundles/data/f00d/a.sty", &b"a"[..])
            .unwrap();
        archive.into_inner().unwrap().finish().unwrap();
        fs::write(folder.join("latex-files.id"), version).unwrap();
    }

    #[test]
    fn installe_les_fichiers_latex_et_retire_les_anciens() {
        let folder = tempfile::tempdir().unwrap();
        let caches = folder.path().join("cache");
        let distribution = caches.join("tectonic-2/bundles/data/f00d");
        for version in ["1", "2"] {
            write_archive(folder.path(), version);
            let compiler = Compiler::new(folder.path(), &caches).unwrap();
            // Reste d'un premier essai interrompu.
            fs::create_dir_all(caches.join(format!("tectonic-{version}.new/x"))).unwrap();
            let mut progress = 0.0;
            compiler.install_files(|value| progress = value).unwrap();
            assert_eq!(progress, 1.0);
            compiler
                .install_files(|_| panic!("déjà installés"))
                .unwrap();
            if version == "1" {
                // Une extension téléchargée pour un document de l'utilisateur, et un fichier que la mise à jour livre aussi.
                let data = caches.join("tectonic-1/bundles/data/f00d");
                fs::write(data.join("tikz.sty"), "tikz").unwrap();
                fs::write(data.join("a.sty"), "ancien").unwrap();
            }
        }
        assert_eq!(fs::read(distribution.join("tikz.sty")).unwrap(), b"tikz");
        assert_eq!(fs::read(distribution.join("a.sty")).unwrap(), b"a");
        let left: Vec<_> = fs::read_dir(&caches).unwrap().flatten().collect();
        assert_eq!(left.len(), 1);
        assert!(!caches.join("tectonic-2/x").exists());
    }

    /// Un faux moteur suffit pour vérifier le lancement, le suivi et l'annulation.
    #[cfg(unix)]
    mod avec_un_faux_moteur {
        use super::*;
        use std::{os::unix::fs::PermissionsExt, time::Duration};

        fn compiler(folder: &Path) -> Compiler {
            Compiler::new(folder, &folder.join("cache")).unwrap()
        }

        fn engine(folder: &Path, script: &str) -> PathBuf {
            let path = folder.join("moteur");
            fs::write(&path, format!("#!/bin/sh\n{script}\n")).unwrap();
            fs::set_permissions(&path, fs::Permissions::from_mode(0o755)).unwrap();
            path
        }

        #[test]
        fn suit_les_telechargements_et_produit_le_pdf() {
            let folder = tempfile::tempdir().unwrap();
            let compiler = compiler(folder.path());
            let program = engine(
                folder.path(),
                "echo 'note: downloading a.sty'; echo 'note: downloading b.sty'; cp document.tex document.pdf",
            );
            let images = [Image {
                name: "image-1.png".into(),
                data: "UE5H".into(),
            }];
            let mut counts = Vec::new();
            let result = compiler.compile(
                &program,
                Job {
                    latex: "contenu",
                    images: &images,
                    ..Job::default()
                },
                |count| counts.push(count),
            );
            assert!(result.unwrap().missing.is_empty());
            assert_eq!(counts, [1, 2]);
            assert_eq!(fs::read(compiler.pdf()).unwrap(), b"contenu");
            let image = compiler.work.path().join("image-1.png");
            assert_eq!(fs::read(image).unwrap(), b"PNG");
        }

        #[test]
        fn s_arrete_quand_on_annule() {
            let folder = tempfile::tempdir().unwrap();
            let compiler = compiler(folder.path());
            let program = engine(folder.path(), "exec sleep 20");
            thread::scope(|scope| {
                let compiling = scope.spawn(|| compiler.compile(&program, Job::default(), |_| ()));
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
