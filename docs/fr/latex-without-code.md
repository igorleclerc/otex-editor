---
title: Écrire du LaTeX sans code
description: Créez un document LaTeX sans connaître les commandes. Titres, équations, tableaux et citations s'écrivent sur la page, et l'application écrit le fichier .tex.
---

# Écrire du LaTeX sans code

On peut créer un document LaTeX sans apprendre une seule commande. Un éditeur LaTeX visuel, aussi appelé WYSIWYG (« ce que vous voyez est ce que vous obtenez »), montre la page et écrit le code à votre place.

## La même chose, écrite deux fois

Voici un petit tableau en code LaTeX :

```latex
\begin{table}[h]
  \centering
  \begin{tabular}{lr}
    \hline
    Ville & Pluie (mm) \\
    \hline
    Brest & 1210 \\
    Marseille & 515 \\
    \hline
  \end{tabular}
  \caption{La pluie en un an}
\end{table}
```

Dans OTex, vous choisissez **Tableau**, puis trois lignes et deux colonnes, et vous tapez dans les cases. Le fichier contient le même genre de code, mais vous n'avez pas à l'écrire.

![Un rapport ouvert dans OTex : la page au centre, le plan à gauche, les propriétés à droite](/shots/fr/writing.webp)

## Ce que vous faites au lieu de taper des commandes

| En code LaTeX | Dans OTex |
| --- | --- |
| `\section{…}` | Cliquer sur **Titre 1** |
| `\begin{itemize}` | Cliquer sur la liste à puces |
| `\frac{a}{b}` | Taper `a/b` dans l'[éditeur d'équations](/fr/equations) |
| `\includegraphics{…}` | [Déposer l'image](/fr/images-and-tables) sur la page |
| `\cite{…}` | Choisir la source dans [une liste](/fr/citations) |
| `\ref{…}` | Choisir la figure ou la section à laquelle renvoyer |
| `\tableofcontents` | **Insertion**, puis la table des matières |

## Ce que vous gardez de LaTeX

- **La typographie.** Le PDF est créé par un vrai moteur LaTeX.
- **La numérotation.** Les sections, les figures, les équations et les renvois restent justes quand le document change.
- **Le fichier.** OTex écrit un `.tex` ordinaire. Un collègue peut le continuer dans un autre éditeur, et vous pouvez [ouvrir le sien](/fr/tex-files).

## Quand le code reste utile

Tout n'a pas son bouton. Un schéma TikZ apparaît dans la page, mais il se modifie par son code : double-cliquez dessus. C'est aussi le cas des tableaux complexes qui viennent d'un autre éditeur. Pour suivre le modèle exact d'une revue, ouvrez son fichier `.tex` dans OTex et écrivez dedans.

## Commencer

1. [Installez OTex](/fr/install). Il est gratuit, sur Mac et Windows.
2. Choisissez un modèle sur l'écran d'accueil.
3. Écrivez, puis cliquez sur **Aperçu PDF**.

[Votre premier document](/fr/first-document) détaille ces étapes. Vous hésitez encore entre plusieurs outils ? [Comparez les éditeurs LaTeX](/fr/latex-editors).
