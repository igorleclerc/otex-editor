---
title: Quel éditeur LaTeX choisir ?
description: Overleaf, TeXstudio, Texmaker, LyX ou OTex ? Ce que chaque éditeur LaTeX fait bien, ce qu'il demande, et lequel convient à votre travail.
---

# Quel éditeur LaTeX choisir ?

Un éditeur LaTeX est l'application dans laquelle on écrit un document LaTeX et on le transforme en PDF. Les bons éditeurs sont très différents les uns des autres. Deux questions suffisent pour réduire le choix : voulez-vous écrire du code, et voulez-vous travailler dans un navigateur ou sur votre ordinateur ?

::: info Qui écrit cette page
Nous créons OTex, l'un des éditeurs présentés ici. Nous donnons ses limites comme celles des autres. Informations vérifiées en décembre 2026.
:::

## La réponse courte

- **Vous voulez écrire sur la page, sans code :** OTex, ou LyX.
- **Vous écrivez à plusieurs en même temps :** Overleaf.
- **Vous connaissez LaTeX et voulez maîtriser tout le code :** TeXstudio ou Texmaker.
- **Vous êtes sous Linux :** TeXstudio, Texmaker ou LyX. OTex n'a pas encore d'installateur pour Linux.

## Côte à côte

| Éditeur | Comment on écrit | Où il fonctionne | LaTeX à installer à part |
| --- | --- | --- | --- |
| **OTex** | Sur la page | Mac, Windows | Non |
| **Overleaf** | En code, ou dans un éditeur visuel | Navigateur | Non |
| **TeXstudio** | En code | Mac, Windows, Linux | Oui |
| **Texmaker** | En code | Mac, Windows, Linux | Oui |
| **LyX** | Dans une vue structurée | Mac, Windows, Linux | Oui |

Les cinq peuvent s'utiliser gratuitement. Overleaf propose aussi des abonnements.

## Overleaf

[Overleaf](https://www.overleaf.com) fonctionne dans le navigateur : il n'y a rien à installer. Plusieurs personnes peuvent écrire dans le même document, et sa galerie de modèles est très fournie. On écrit le code, ou on passe à son éditeur visuel.

Vos documents sont enregistrés en ligne, et il faut une connexion pour tout ce qui dépasse une courte coupure. L'offre gratuite permet [un seul collaborateur par projet](https://docs.overleaf.com/getting-started/creating-an-account/getting-started-faq).

## TeXstudio et Texmaker

[TeXstudio](https://www.texstudio.org) et [Texmaker](https://www.xm1math.net/texmaker/) sont deux éditeurs de code gratuits. TeXstudio est né à partir de Texmaker, et les deux se ressemblent encore. Ils complètent les commandes, vérifient l'orthographe et montrent le PDF à côté du code.

Ils conviennent à ceux qui connaissent LaTeX, ou qui veulent l'apprendre. Il faut d'abord installer une distribution, comme TeX Live ou MiKTeX.

## LyX

[LyX](https://www.lyx.org) est le plus ancien éditeur visuel de cette liste, et c'est un logiciel libre. On voit les titres, les listes et les équations au lieu du code, mais pas la page finale : LyX montre la structure, et le PDF montre la mise en page.

Il enregistre les documents dans son propre format, `.lyx`. Il importe et exporte des fichiers `.tex`, mais un fichier complexe peut perdre quelque chose dans la conversion.

## OTex

OTex montre la page telle qu'elle sera imprimée, et vous écrivez dessus. Il travaille directement dans les fichiers `.tex`, donc sans conversion : ce que vous ne touchez pas reste identique. Le moteur LaTeX est inclus, et vos documents restent sur votre ordinateur.

C'est aussi le plus jeune de ces éditeurs, et il a des limites :

- il en est encore à ses versions 0.x, gardez donc une copie de vos documents importants ;
- il n'y a pas encore d'installateur pour Linux ;
- on ne peut pas écrire à deux dans le même document en même temps ;
- on peut modifier le code d'une équation, d'un tableau ou d'un schéma, mais il n'y a pas encore de vue du code entier ;
- les styles `biblatex` qui exigent Biber ne marchent pas.

## Essayer avant de choisir

Un fichier `.tex` n'est lié à aucun éditeur. Vous pouvez commencer un document dans OTex, l'ouvrir dans TeXstudio et l'envoyer à quelqu'un qui utilise Overleaf. Un essai ne vous coûte que quelques minutes.

**Ensuite :** [installez OTex](/fr/install), ou voyez comment [écrire du LaTeX sans code](/fr/latex-without-code).
