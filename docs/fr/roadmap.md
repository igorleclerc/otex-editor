---
description: "Ce qui est prévu pour OTex Editor, l'éditeur LaTeX visuel et gratuit : vue du code LaTeX, tableaux complexes, théorèmes, Zotero, export Word, Linux et plus."
outline: 2
---

<script setup>
import Feature from '../.vitepress/theme/roadmap/Feature.vue'
import '../.vitepress/theme/roadmap/roadmap.css'
</script>

# Feuille de route

Ce qui est prévu pour OTex, version par version. L'ordre peut changer, et il n'y a pas de dates.

<div class="roadmap-path">

- [**0.1** Disponible](/fr/changelog)
- [**0.2** Imprimer et réutiliser](#v0-2)
- [**0.3** Documents complexes](#v0-3)
- [**0.4** Vos autres outils](#v0-4)
- [**1.0** Complet et fiable](#v1-0)
- [**Ensuite** IA et extensions](#later)

</div>

## 0.2 : imprimer et réutiliser {#v0-2}

Les gestes de tous les jours, avec moins d'attente.

<div class="roadmap-features">
<Feature drawing="print">

### Impression

Imprimer le document directement depuis OTex, sans exporter de PDF d'abord.

</Feature>
<Feature drawing="template">

### Vos propres modèles

Enregistrer un document comme modèle, avec sa page de garde et ses réglages, pour commencer le suivant.

</Feature>
<Feature drawing="news">

### Une fenêtre « Nouveautés »

Après une mise à jour, voir ce qui a changé sans quitter OTex.

</Feature>
<Feature drawing="speed">

### Longs documents plus rapides

Ouvrir, parcourir et modifier des documents de plusieurs centaines de pages avec moins d'attente.

</Feature>
</div>

## 0.3 : documents complexes {#v0-3}

Ce que demandent les documents scientifiques et techniques, et le code pour ceux qui le veulent.

<div class="roadmap-features">
<Feature drawing="code">

### Vue du code LaTeX

Voir le code de tout le document et le modifier. La page suit, et inversement.

</Feature>
<Feature drawing="table">

### Tableaux complexes

Modifier case par case les tableaux à cases fusionnées, même s'ils viennent d'un autre éditeur.

</Feature>
<Feature drawing="theorem">

### Théorèmes et définitions

Insérer des théorèmes, des définitions et des preuves, numérotés automatiquement.

</Feature>
<Feature drawing="figure">

### Figures à leur place définitive

Voir chaque figure sur la page où LaTeX la mettra dans le PDF.

</Feature>
</div>

## 0.4 : vos autres outils {#v0-4}

OTex se relie à ce que vous utilisez déjà.

<div class="roadmap-features">
<Feature drawing="zotero">

### Zotero

Choisir une source dans votre bibliothèque Zotero et la citer, sans exporter de fichier.

</Feature>
<Feature drawing="word">

### Export Word

Créer un `.docx` pour ceux qui en demandent un.

</Feature>
<Feature drawing="github">

### GitHub

Envoyer votre document sur un dépôt GitHub depuis OTex, pour le garder en sécurité ou le partager.

</Feature>
<Feature drawing="linux">

### Linux

Installer OTex sur Linux, comme sur Mac et Windows.

</Feature>
</div>

## 1.0 : complet et fiable {#v1-0}

La version 1.0 sortira quand tout ce qui précède sera terminé et marchera bien au quotidien. Elle n'a pas de date.

## Après la 1.0 {#later}

Deux projets plus vastes, une fois l'éditeur lui-même complet.

<div class="roadmap-features">
<Feature drawing="ai">

### Mode IA

Connecter ChatGPT ou Claude pour se faire aider sur un passage. C'est vous qui décidez de l'utiliser ou non.

</Feature>
<Feature drawing="plugins">

### Extensions

Installer des ajouts créés par d'autres, ou écrire les vôtres.

</Feature>
</div>

## Idées {#ideas}

Elles n'ont pas encore de version.

- **Historique des versions** : revenir à un état précédent du document.
- **Glossaire** : définir une fois les termes et les sigles, et les lister à la fin.
- **Blocs de code** : montrer du code source avec ses couleurs.
- **Mise en page sur deux colonnes** : comme dans beaucoup de revues scientifiques.
- **Mode concentration** : seulement la page, sans rien autour.
- **Notes de fin** : des notes réunies à la fin du document.
- **Impression plus rapide sous Windows** : envoyer le PDF tel quel à l'imprimante, comme sur Mac, au lieu d'une image par feuille.
- **Écrire à plusieurs** : plusieurs personnes dans le même document. Bien plus tard, car il faut des serveurs.

Ce qui est déjà fait se trouve dans les [nouveautés](/fr/changelog).

Une idée, ou quelque chose qui vous manque ? [Ouvrez une discussion sur GitHub](https://github.com/igorleclerc/otex-editor/issues).
