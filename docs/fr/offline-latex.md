---
title: Utiliser LaTeX hors ligne, sans rien installer d'autre
description: Un éditeur LaTeX hors ligne, moteur inclus. Écrivez et créez le PDF sur votre ordinateur, sans TeX Live ni MiKTeX, et sans compte.
---

# Utiliser LaTeX hors ligne, sans rien installer d'autre

Pour utiliser LaTeX sur un ordinateur, on installe d'habitude deux choses : une distribution, qui contient LaTeX lui-même, puis un éditeur. OTex contient les deux. Une fois l'application installée, vous écrivez et créez vos PDF sans connexion.

## Trois façons d'utiliser LaTeX

| | Distribution et éditeur | Service en ligne | OTex |
| --- | --- | --- | --- |
| **À installer** | Deux programmes, jusqu'à plusieurs gigaoctets | Rien | Une application |
| **Sans connexion** | Oui | Très peu | Oui |
| **Vos fichiers** | Sur votre ordinateur | Sur un serveur | Sur votre ordinateur |
| **Compte** | Non | Oui | Non |
| **Extensions LaTeX** | Toutes, avec une installation complète | Presque toutes | Les plus courantes, les autres à la demande |

## Ce qui marche sans connexion

- Écrire, avec des équations, des tableaux, des images et des citations.
- Créer le PDF de tout document fait avec OTex.
- Vérifier l'orthographe, en français et en anglais.
- Ouvrir un `.tex` écrit ailleurs, si ses extensions sont incluses ou déjà téléchargées.

## Ce qui demande une connexion

- **Une extension plus rare.** OTex la télécharge la première fois qu'un document la demande, puis la garde.
- **Une source trouvée par son DOI ou son ISBN.** Vous pouvez aussi la saisir à la main, ou importer un fichier `.bib`.
- **Les mises à jour** d'OTex.

::: tip Avant de partir
Si vous emportez un document écrit ailleurs, ouvrez-le et créez son PDF une fois pendant que vous êtes connecté. OTex a ensuite ce qu'il lui faut.
:::

## Si vous avez déjà TeX Live ou MiKTeX

Gardez-les. OTex ne s'en sert pas et n'y change rien. Il crée les PDF avec [Tectonic](https://tectonic-typesetting.github.io), un moteur LaTeX moderne. Une distribution complète reste préférable s'il vous faut Biber ou un moteur particulier comme LuaLaTeX.

**Ensuite :** [installez OTex](/fr/install), ou [comparez les éditeurs LaTeX](/fr/latex-editors).
