# OTex Editor

Éditeur LaTeX moderne et simple : on écrit dans une interface visuelle, sans taper de commandes LaTeX.

**État actuel :** la page est modifiable : styles, polices, listes, titres numérotés, plan et pages A4. Les documents s'ouvrent et s'enregistrent au format `.otex`. La compilation en PDF n'est pas encore branchée, donc certains boutons ne font rien.

## Lancer l'application

Il faut [Rust](https://rustup.rs) 1.94 ou plus récent (`rustup update stable` pour le mettre à jour), [Node.js](https://nodejs.org) 22 ou plus récent, et les [prérequis de Tauri](https://tauri.app/start/prerequisites/) pour votre système.

```sh
npm install
npm run tauri dev
```

Autres commandes :

| Commande | Effet |
| --- | --- |
| `npm run dev` | L'interface seule, dans un navigateur : <http://localhost:1420> |
| `npm run check` | Vérifie les types de l'interface |
| `npm test` | Lance les tests de l'éditeur |
| `npm run tauri build` | Produit l'installeur pour votre système |

## Structure

```
src-tauri/          Le cœur en Rust : fenêtre, puis fichiers et compilation
src/styles/         La charte en variables CSS (tokens.css), clair et sombre
src/editor/         L'éditeur ProseMirror : schéma, commandes, plan, pagination
src/ui/             Menus, plan, page, panneau de droite, barre d'état
src/ui/ribbon/      Le ruban : un fichier par onglet
src/state/          L'état partagé de l'interface
src/assets/fonts/   Latin Modern et TeX Gyre, les polices des documents (licence GUST)
```

## Pile

- [Tauri 2](https://tauri.app) et Rust pour l'application
- [Svelte 5](https://svelte.dev) et TypeScript pour l'interface
- [ProseMirror](https://prosemirror.net) pour l'édition
- À venir : [Tectonic](https://tectonic-typesetting.github.io) pour la compilation

L'icône actuelle est provisoire.
