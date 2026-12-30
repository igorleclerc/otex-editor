---
description: "Où OTex garde votre fichier .tex, ses images et ses sources, comment marche l'enregistrement automatique, et comment récupérer un document."
---

# Enregistrer et récupérer

## Où se trouve votre document

Un document est un fichier `.tex` ordinaire, que n'importe quel outil LaTeX peut lire. OTex enregistre ses images dans un dossier `images` et ses sources dans un fichier `.bib`, juste à côté. Si vous déplacez le document, déplacez-les aussi.

## Enregistrement automatique

Pour qu'OTex enregistre dès que vous faites une pause, ouvrez les réglages et activez **Enregistrer automatiquement**. Ce réglage est désactivé au départ, et demande un document déjà enregistré une fois.

## Enregistrer comme modèle

Pour commencer d'autres documents à partir de celui-ci, choisissez **Fichier**, **Enregistrer comme modèle…**. Donnez un nom au modèle, puis choisissez ce qu'il garde :

- **Tout le document** : le texte, les images et les tableaux restent en place.
- **Les titres, sans le texte** : le plan est prêt, il reste à écrire.
- **Seulement la page de garde et les réglages** : le document commence par une page vide.

La police, les marges, l'en-tête, le pied de page et le style des citations sont toujours gardés. Votre document ne change pas.

Vos modèles sont sur l'écran d'accueil, dans **Modèles**, sous **Mes modèles**. Cliquez sur l'un d'eux pour commencer un document. Le bouton **…** permet de le modifier, de le renommer ou de le supprimer.

Un modèle tiré d'un fichier `.tex` venu d'ailleurs emporte aussi les fichiers que ce document utilise, comme ses chapitres, ses images et ses styles. OTex vous demande alors où créer le nouveau document : choisissez un dossier vide.

## Après un arrêt brutal

OTex garde une copie de secours pendant que vous écrivez, même sans enregistrement automatique. Si l'application s'arrête avant que vous ayez enregistré, elle propose de récupérer votre document à l'ouverture suivante. Choisissez **Reprendre** pour retrouver votre texte, ou **Supprimer la copie** si vous n'en avez pas besoin.
