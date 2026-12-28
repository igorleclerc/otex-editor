---
description: "Signalez un problème, lancez OTex Editor depuis son code source ou améliorez sa documentation. OTex est un éditeur LaTeX open source."
---

# Contribuer

OTex est un logiciel libre, et son code est [sur GitHub](https://github.com/igorleclerc/otex-editor).

## Signaler un problème

[Ouvrez une discussion](https://github.com/igorleclerc/otex-editor/issues), en français ou en anglais. Dites ce que vous avez fait, ce que vous attendiez et ce qui s'est passé. Si un fichier `.tex` s'affiche mal, joignez le plus petit morceau qui montre le problème. Les discussions sont publiques : n'y joignez pas de document confidentiel.

## Lancer OTex depuis son code source

Il faut Rust 1.94 ou plus récent, Node.js 22 ou plus récent, et les [prérequis de Tauri](https://tauri.app/start/prerequisites/) pour votre système.

```sh
git clone https://github.com/igorleclerc/otex-editor
cd otex-editor
npm install
npm run tauri dev
```

La première fois, cela télécharge le moteur LaTeX et ses extensions. Comptez quelques minutes.

Le [README](https://github.com/igorleclerc/otex-editor#readme), en anglais, décrit la structure du code et les autres commandes.

## Améliorer cette documentation

Chaque page a en bas un lien pour proposer une modification. Chaque page existe en anglais dans `docs` et en français dans `docs/fr`. Pour voir le site sur votre ordinateur :

```sh
cd docs
npm install
npm run dev
```
