---
title: "Créer un PDF avec LaTeX"
description: "Prévisualisez et exportez le PDF d'un document LaTeX, sans connexion, et voyez que faire s'il n'apparaît pas."
---

# Créer le PDF

Cliquez sur **Aperçu PDF** en haut à droite. OTex crée le PDF et le montre à la place du document. **Revenir au document** vous ramène à votre texte.

![L'aperçu du PDF, avec les pages en petit à gauche](/shots/fr/pdf.webp)

Cliquez sur **Exporter en PDF** pour l'enregistrer.

## Imprimer

À partir de la version 0.2, choisissez **Imprimer…** dans le menu **Fichier**, ou appuyez sur <kbd>Ctrl</kbd> <kbd>P</kbd> (<kbd>⌘</kbd> <kbd>P</kbd> sur Mac). Le bouton **Imprimer** de l'aperçu PDF ouvre la même fenêtre.

1. Choisissez les pages : toutes, celle que vous voyez, ou certaines, comme `1, 3-8`. Les numéros sont ceux du PDF, où la page de garde est la première.
2. Décochez **Imprimer la page de garde** si vous n'en voulez pas.
3. Choisissez une ou deux pages par feuille. L'aperçu montre chaque feuille.
4. Cliquez sur **Imprimer…**. La fenêtre de votre système s'ouvre, avec l'imprimante, les copies, la couleur et le recto verso.

## Sans connexion

Le moteur LaTeX, Tectonic, est livré avec OTex, ainsi que les extensions LaTeX les plus courantes. Le PDF d'un document créé par OTex ne demande jamais de connexion.

Un `.tex` écrit ailleurs peut employer une extension plus rare. OTex la télécharge la première fois, puis la garde, même après une mise à jour.

## Si le PDF n'apparaît pas

OTex dit ce qui a arrêté le moteur, avec la ligne du fichier quand il la connaît. Les causes habituelles sont :

- une commande d'une extension que le fichier ne charge pas ;
- une extension rare, sans connexion pour la télécharger ;
- sous Windows, un PDF exporté encore ouvert dans un autre programme. Fermez-le, puis exportez à nouveau.
