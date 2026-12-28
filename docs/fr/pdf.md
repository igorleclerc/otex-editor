---
title: "Créer un PDF avec LaTeX"
description: "Prévisualisez et exportez le PDF d'un document LaTeX, sans connexion, et voyez que faire s'il n'apparaît pas."
---

# Créer le PDF

Cliquez sur **Aperçu PDF** en haut à droite. OTex crée le PDF et le montre à la place du document. **Revenir au document** vous ramène à votre texte.

![L'aperçu du PDF, avec les pages en petit à gauche](/shots/fr/pdf.webp)

Cliquez sur **Exporter en PDF** pour l'enregistrer.

## Sans connexion

Le moteur LaTeX, Tectonic, est livré avec OTex, ainsi que les extensions LaTeX les plus courantes. Le PDF d'un document créé par OTex ne demande jamais de connexion.

Un `.tex` écrit ailleurs peut employer une extension plus rare. OTex la télécharge la première fois, puis la garde, même après une mise à jour.

## Si le PDF n'apparaît pas

OTex dit ce qui a arrêté le moteur, avec la ligne du fichier quand il la connaît. Les causes habituelles sont :

- une commande d'une extension que le fichier ne charge pas ;
- une extension rare, sans connexion pour la télécharger ;
- sous Windows, un PDF exporté encore ouvert dans un autre programme. Fermez-le, puis exportez à nouveau.
