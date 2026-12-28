# OTex Editor

A free, open source LaTeX editor for Mac and Windows: you write on the page, as it will be printed, without typing LaTeX commands. The O stands for *open*.

OTex works directly in `.tex` files. It creates them, and it opens the ones written elsewhere.

**[otex-editor.org](https://otex-editor.org)**: documentation, changelog and roadmap

![OTex Editor with a scientific document: the outline on the left, the page in the middle](docs/public/shots/writing.webp)

> OTex Editor is still in its 0.x versions. Keep a copy of important documents.

## What it does

- **Write visually.** Styles, lists, images side by side, tables, equations, footnotes, links, cross-references, table of contents, title page, page format, header and footer.
- **Cite.** Add a source from a DOI, an ISBN or a `.bib` file, and choose the citation style.
- **Start quickly.** Templates for reports, articles, technical documentation, books and more.
- **Make it yours.** Interface in English and French, light or dark theme, your own main color, 24 icon sets. Each document has its own language.
- **Check spelling.** English and French, offline, with your own dictionary.
- **Export to PDF offline.** The LaTeX engine ships with the application: there is no distribution to install.
- **Open any `.tex`.** Title pages, tables, boxes and TikZ figures appear in the page. The passages you do not touch are written back exactly as they were. Chapters kept in their own files with `\input` or `\include` are shown and edited in place, and saved in their own file.

Planned for later: tables from other editors edited cell by cell, glossary, two-column layout, focus mode, endnotes, code blocks, a LaTeX code view.

## Run it from source

You need [Rust](https://rustup.rs) 1.94 or newer (`rustup update stable` updates it), [Node.js](https://nodejs.org) 22 or newer, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```sh
npm install
npm run tauri dev
```

The first run downloads Tectonic, the engine that makes the PDFs (about 25 MB), then the LaTeX files that ship with the application (about 45 MB). Allow a few minutes. The installed application already contains everything.

Other commands:

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the interface alone, in a browser: <http://localhost:1420> |
| `npm run check` | Checks the types of the interface |
| `npm test` | Runs the editor tests |
| `npm run tectonic` | Installs Tectonic and its LaTeX files in `src-tauri/binaries`. Run it before calling `cargo` by hand |
| `npm run tauri build` | Builds the installer for your system |

### Build the installers

On GitHub, open **Actions**, **Installateurs**, then **Run workflow**. It builds the installers for Mac (Apple Silicon and Intel) and Windows. Download them at the bottom of the page about twenty minutes later.

On your own machine, `npm run tauri build` writes the installer for your system to `src-tauri/target/release/bundle/`.

The installers are not signed with a paid developer account, so the system asks for confirmation the first time:

- **Mac:** after the refusal, open System Settings, Privacy & Security, then click “Open Anyway”.
- **Windows:** click “More info”, then “Run anyway”.

### Publish a version

1. Change `version` in `package.json`, then merge into `main`.
2. Push a tag with the same number: `git tag v1.2.0 && git push origin v1.2.0`.

GitHub builds the installers, signs them and publishes them in **Releases**. The next time they start, installed applications download that version behind the splash screen, check its signature and restart. “Later” opens the editor without waiting.

Signing needs two repository secrets, `TAURI_SIGNING_PRIVATE_KEY` and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Without the private key, installed applications would refuse every update: keep it somewhere safe. The public key is in `src-tauri/tauri.conf.json`.

## How OTex treats LaTeX files

A document created by OTex is an ordinary `.tex` file (XeLaTeX), with its images in `images/` and its sources in a `.bib` file. Its settings live in a comment of the preamble, which the application reads back. Commands added after “fin des réglages d'OTex” are kept. If the preamble is edited by hand, the file is treated like one written elsewhere.

In a file written elsewhere, the PDF follows the settings of that file, with its images, its chapters and its bibliography, BibTeX or `biblatex`. LaTeX that OTex does not know is compiled and shown as a picture; double-click it to edit its code.

Tectonic cannot prevent a document from writing files on your computer. OTex therefore asks, once per folder, whether you trust its author.

## Structure

```
src-tauri/          The Rust core: window, files, PDF compilation
scripts/            Installs Tectonic and its LaTeX files
src/styles/         The design tokens as CSS variables (tokens.css), light and dark
src/editor/         The ProseMirror editor: schema, commands, outline, pagination, LaTeX reader and writer
src/ui/             Menus, outline, page, right panel, status bar
src/ui/home/        The home screen: templates and recent documents
src/ui/menus.ts     Every command: top menus, right click and command search
src/ui/ribbon/      The ribbon, one file per tab
src/state/          The shared state of the interface
src/assets/fonts/   The document fonts (each with its licence)
src-tauri/dictionaries/  The spelling dictionaries (each with its licence)
docs/               The documentation site (VitePress), published by GitHub Actions
```

Code comments are in French for now. Contributions in English are welcome.

## Built with

- [Tauri 2](https://tauri.app) and Rust for the application
- [Svelte 5](https://svelte.dev) and TypeScript for the interface
- [ProseMirror](https://prosemirror.net) for editing
- [Tectonic](https://tectonic-typesetting.github.io) (MIT) to make the PDF, [PDF.js](https://mozilla.github.io/pdf.js/) to show it
- [MathLive](https://mathlive.io) (MIT) to write and draw equations

The current icon is a placeholder.

## Authors

A project by [@igorleclerc](https://github.com/igorleclerc), developed with Claude (Anthropic).

## Licence

OTex Editor is free software under the [GNU General Public License, version 3](LICENSE): anyone may use, change and share it, as long as the modified versions they distribute stay free. The fonts and tools listed above keep their own licences.
