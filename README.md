# OTex Editor

Éditeur LaTeX moderne et simple : on écrit dans une interface visuelle, sans taper de commandes LaTeX.

**État actuel :** la page est modifiable : styles, polices, listes, titres numérotés, plan et pages A4. Les images s'insèrent, se collent ou se déposent dans la page, seules ou côte à côte, avec une légende et un numéro de figure. Les tableaux ont une légende, un en-tête, des bordures au choix et des colonnes réglables. Les documents s'ouvrent et s'enregistrent au format `.otex`. L'aperçu PDF s'ouvre à la place du document, et le PDF s'exporte. Certains boutons du ruban ne font encore rien.

## Lancer l'application

Il faut [Rust](https://rustup.rs) 1.94 ou plus récent (`rustup update stable` pour le mettre à jour), [Node.js](https://nodejs.org) 22 ou plus récent, et les [prérequis de Tauri](https://tauri.app/start/prerequisites/) pour votre système.

```sh
npm install
npm run tauri dev
```

La première fois, cette commande télécharge Tectonic, le moteur qui produit les PDF (environ 25 Mo), puis les fichiers LaTeX livrés avec l'application (environ 45 Mo). Comptez quelques minutes. L'application installée, elle, contient déjà tout et produit des PDF hors ligne.

Autres commandes :

| Commande | Effet |
| --- | --- |
| `npm run dev` | L'interface seule, dans un navigateur : <http://localhost:1420> |
| `npm run check` | Vérifie les types de l'interface |
| `npm test` | Lance les tests de l'éditeur |
| `npm run tectonic` | Installe Tectonic et ses fichiers LaTeX dans `src-tauri/binaries`, à faire avant un `cargo` lancé à la main |
| `npm run tauri build` | Produit l'installeur pour votre système |

## Structure

```
src-tauri/          Le cœur en Rust : fenêtre, fichiers et compilation en PDF
scripts/            L'installation de Tectonic et de ses fichiers LaTeX
src/styles/         La charte en variables CSS (tokens.css), clair et sombre
src/editor/         L'éditeur ProseMirror : schéma, commandes, plan, pagination, traduction en LaTeX
src/ui/             Menus, plan, page, panneau de droite, barre d'état
src/ui/ribbon/      Le ruban : un fichier par onglet
src/state/          L'état partagé de l'interface
src/assets/fonts/   Latin Modern et TeX Gyre, les polices des documents (licence GUST)
```

## Pile

- [Tauri 2](https://tauri.app) et Rust pour l'application
- [Svelte 5](https://svelte.dev) et TypeScript pour l'interface
- [ProseMirror](https://prosemirror.net) pour l'édition
- [Tectonic](https://tectonic-typesetting.github.io) (licence MIT) pour produire le PDF, [PDF.js](https://mozilla.github.io/pdf.js/) pour l'afficher
- [MathLive](https://mathlive.io) (licence MIT) pour écrire et dessiner les équations

L'icône actuelle est provisoire.
