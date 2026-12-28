---
description: "LaTeX expliqué simplement : à quoi il sert, ce qu'il fait bien, ce qui est plus difficile, et les mots que vous allez croiser."
---

# Qu'est-ce que LaTeX ?

LaTeX est un système pour créer des documents. Vous écrivez le texte et vous dites ce qu'est chaque partie : un titre, une section, une figure, une citation. LaTeX met alors les pages en forme, numérote tout et crée le PDF.

On prononce « la-tek ». Il est gratuit et fonctionne sur tous les systèmes.

## L'idée : dire ce que c'est, pas à quoi ça ressemble

Dans un traitement de texte, on met souvent en forme à la main : ce titre en 16 points, cet espace un peu plus grand. En LaTeX, on écrit « ceci est un titre de section ». Le style du document décide de sa taille, de sa police et de l'espace autour.

L'effet est très concret. Si vous changez de style, tout le document suit, et deux titres de même niveau se ressemblent toujours.

Un fichier LaTeX est du texte simple, avec des commandes qui commencent par une barre oblique inversée :

```latex
\documentclass{article}
\usepackage[french]{babel}
\begin{document}

\section{La période d'un pendule}

Un pendule oscille avec une période qui dépend de sa longueur :

\begin{equation}
  T = 2\pi \sqrt{\frac{L}{g}}
\end{equation}

\end{document}
```

LaTeX lit ce fichier et crée un PDF. La section reçoit son numéro, et l'équation aussi.

## Ce qu'il fait bien

- **Les longs documents.** Une thèse de 300 pages reste aussi facile à manier qu'une lettre. Chaque chapitre peut avoir son propre fichier.
- **Les numéros et les renvois.** Les sections, les figures, les tableaux et les équations se numérotent seuls. « Voir la figure 12 » reste juste quand vous ajoutez une figure avant elle.
- **Les mathématiques.** Les équations ont fait connaître LaTeX, et elles restent sa grande force.
- **Les bibliographies.** Vos sources sont dans un seul fichier. LaTeX écrit les citations et la liste dans le style demandé.
- **La typographie.** LaTeX choisit les coupures de ligne à l'échelle du paragraphe, coupe les mots et espace les lettres avec soin. C'est pour cela que ses pages sont agréables à lire.
- **Des fichiers durables.** Un `.tex` est du texte. N'importe quel ordinateur peut l'ouvrir, et il ne dépend ni d'une entreprise ni d'un logiciel.

## Ce qui est plus difficile

- **Il faut apprendre les commandes.** Les premières heures sont lentes, et un tableau peut prendre vingt lignes.
- **On ne voit pas le résultat en écrivant.** On écrit du code, on crée le PDF, on regarde, puis on revient.
- **Les erreurs sont difficiles à lire.** Une accolade oubliée peut bloquer tout le document, avec un message qui ne dit pas où.
- **Les mises en page libres ne sont pas son fort.** Pour une affiche ou une page de magazine où chaque élément se place à la main, un logiciel de mise en page convient mieux.

::: tip C'est la raison d'être d'OTex
OTex garde la qualité et les fichiers de LaTeX, et retire le code. Vous écrivez sur la page, et OTex écrit le LaTeX. [Écrivez votre premier document](/fr/first-document).
:::

## Une courte histoire

- **1977 :** Donald Knuth, mathématicien et informaticien, est déçu par l'impression de ses livres. Il commence à écrire son propre programme de composition, TeX.
- **Début des années 1980 :** Leslie Lamport construit LaTeX par-dessus TeX. TeX place les lettres sur la page, et LaTeX apporte les commandes pour les sections, les figures et les renvois.
- **1994 :** LaTeX 2ε paraît. C'est toujours le LaTeX que l'on utilise aujourd'hui.
- **Aujourd'hui :** une équipe de bénévoles, le [LaTeX Project](https://www.latex-project.org), s'en occupe. Des milliers d'extensions, écrites par les utilisateurs, ajoutent ce qu'il ne fait pas seul.

## Les mots que vous allez croiser

| Mot | Sens |
| --- | --- |
| **TeX** | Le programme sous LaTeX, qui place chaque lettre. |
| **Classe** | Le genre de document : `article`, `report`, `book`, `letter`. |
| **Extension**, ou *package* | Un complément : `tikz` dessine des schémas, `biblatex` gère les sources. |
| **Préambule** | Le début du fichier, avant `\begin{document}`, où se trouvent les réglages. |
| **Compiler** | Transformer le fichier `.tex` en PDF. |
| **Distribution** | LaTeX et ses extensions, prêts à installer : TeX Live, MiKTeX, MacTeX. OTex n'en a pas besoin. |

**Ensuite :** [Qui utilise LaTeX, et comment ?](/fr/who-uses-latex)
