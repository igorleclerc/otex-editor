# OTex Editor

Éditeur LaTeX moderne et simple : on écrit dans une interface visuelle, sans taper de commandes LaTeX.

**État actuel :** on part d'un modèle ou d'une page vierge depuis l'écran d'accueil, on écrit sur la page telle qu'elle sera, et le PDF s'exporte. L'éditeur gère les styles, les images, les tableaux, les équations, les notes, les liens, la bibliographie (DOI, ISBN, `.bib`), les renvois, les tables automatiques, la page de garde, le format de la page, l'en-tête et le pied de page. Les documents sont des fichiers `.tex`, avec leurs images dans `images/` et leurs sources dans un `.bib`. L'éditeur ouvre aussi les `.tex` écrits ailleurs : il montre leurs schémas et leurs tableaux, et ne réécrit que ce que l'on modifie. Les anciens documents `.otex` s'ouvrent encore et s'enregistrent en `.tex`. Tout ce qui est visible dans l'interface fonctionne.

Prévu pour la v2 : glossaire, mise en page sur deux colonnes, mode concentration, notes de fin, blocs de code, vue du code LaTeX, correcteur orthographique.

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
| `npm run tauri build` | Produit l'installateur pour votre système |

### Créer les installateurs

L'onglet **Actions** de GitHub, **Installateurs**, puis **Run workflow** construit ceux pour Mac (Apple Silicon et Intel) et pour Windows. Ils se téléchargent en bas de la page, une vingtaine de minutes plus tard.

Sur votre machine, `npm run tauri build` écrit l'installateur de votre système dans `src-tauri/target/release/bundle/`.

Les installateurs associent les fichiers `.tex` et `.otex` à l'application, mais ils ne sont pas signés par un compte développeur payant. Le système demande donc une confirmation au premier lancement :

- **Mac** : après le refus, ouvrir Réglages Système, Confidentialité et sécurité, puis cliquer sur « Ouvrir quand même ».
- **Windows** : cliquer sur « Informations complémentaires », puis « Exécuter quand même ».

### Publier une version

1. Changer `version` dans `package.json`, puis fusionner dans `main`.
2. Poser l'étiquette du même numéro : `git tag v1.2.0 && git push origin v1.2.0`.

GitHub construit les installateurs, les signe et les publie dans **Releases**. Au démarrage suivant, les applications déjà installées téléchargent cette version derrière l'écran d'accueil, vérifient sa signature et redémarrent. « Plus tard » ouvre l'éditeur sans attendre.

La signature demande deux secrets du dépôt, `TAURI_SIGNING_PRIVATE_KEY` et `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`. Sans la clé privée, les applications installées refuseraient toute mise à jour : il faut la garder en lieu sûr. La clé publique est dans `src-tauri/tauri.conf.json`.

## Fichiers LaTeX

Un document créé par OTex est un `.tex` ordinaire (XeLaTeX) : ses réglages sont dans un commentaire du préambule, que l'application relit. Les commandes ajoutées après « fin des réglages d'OTex » sont gardées. Si ce préambule est modifié à la main, le fichier est traité comme un `.tex` venu d'ailleurs.

OTex ouvre aussi les fichiers `.tex` écrits ailleurs et travaille directement dedans. Les passages que l'on ne touche pas sont réécrits à l'identique, et le LaTeX inconnu s'affiche comme du code, modifiable dans la page. Le PDF suit les réglages du fichier, avec ses images, ses chapitres et sa bibliographie, BibTeX ou `biblatex`. Tectonic ne sait pas empêcher un document d'écrire des fichiers : OTex demande donc, une fois par dossier, si l'auteur est de confiance.

## Structure

```
src-tauri/          Le cœur en Rust : fenêtre, fichiers et compilation en PDF
scripts/            L'installation de Tectonic et de ses fichiers LaTeX
src/styles/         La charte en variables CSS (tokens.css), clair et sombre
src/editor/         L'éditeur ProseMirror : schéma, commandes, plan, pagination, traduction en LaTeX
src/ui/             Menus, plan, page, panneau de droite, barre d'état
src/ui/home/        L'écran d'accueil : modèles et documents récents
src/ui/menus.ts     Toutes les commandes : menus du haut, clic droit et recherche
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

## Auteurs

Un projet de [@igorleclerc](https://github.com/igorleclerc), développé avec Claude (Anthropic).

## Licence

OTex Editor est un logiciel libre, sous [licence GPL version 3](LICENSE) : chacun peut l'utiliser, le modifier et le partager, à condition que les versions modifiées qu'il diffuse restent libres. Les polices et les outils cités plus haut gardent leur propre licence.
