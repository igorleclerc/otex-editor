---
title: "Ouvrir et modifier un fichier .tex"
description: "Ouvrez un fichier .tex et voyez ses pages au lieu de son code. OTex ne réécrit que les passages que vous modifiez."
---

# Ouvrir un .tex existant

Choisissez **Fichier**, **Ouvrir**. OTex montre le document sous forme de pages, et non de code, et travaille dans votre fichier.

## Ce qui arrive à votre fichier

- **Ce que vous ne touchez pas reste identique.** OTex ne réécrit que les passages que vous modifiez.
- **Les chapitres restent dans leurs fichiers.** Le texte appelé par `\input` ou `\include` s'affiche à sa place. Quand vous le modifiez, OTex l'enregistre dans son propre fichier.
- **Vos réglages restent.** La page, les polices et la bibliographie suivent le début de votre fichier.

## Schémas, tableaux et autre LaTeX

Les figures TikZ, les graphiques et les tableaux apparaissent dans la page. Cliquez pour en sélectionner un, et double-cliquez pour modifier son code.

À la première ouverture d'un document, ses schémas peuvent demander quelques secondes. Le bas de la fenêtre affiche **Mise en page et schémas en cours…** jusqu'à ce qu'ils soient prêts. OTex les garde ensuite pour la prochaine fois.

## « Faites-vous confiance à l'auteur de ce document ? »

Pour dessiner les schémas et créer le PDF, OTex exécute les commandes LaTeX du fichier. Un document malveillant pourrait s'en servir pour modifier des fichiers sur votre ordinateur. OTex pose donc la question une fois par dossier. Répondez **Faire confiance** seulement si vous savez d'où vient le document. Sinon, vous pouvez tout de même le lire et modifier son texte.

## Limites connues

- L'écran suit le PDF de près, mais une ligne peut tomber sur une autre page. LaTeX déplace aussi certaines figures vers un meilleur endroit. C'est le PDF qui fait foi.
- OTex crée les PDF avec Tectonic, qui contient BibTeX mais pas Biber. La plupart des styles `biblatex` marchent. Ceux qui exigent Biber, comme `apa`, ne marchent pas.
