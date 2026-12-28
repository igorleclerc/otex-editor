---
description: "Sciences, ingénierie, lettres, entreprises, édition : qui écrit en LaTeX, avec quels outils, et comment partager un document."
---

# Qui utilise LaTeX, et comment ?

LaTeX est surtout connu des scientifiques, mais il convient à tout document long, structuré ou plein de références.

## Selon le domaine

| Domaine | Ce qu'on y écrit | Pourquoi LaTeX |
| --- | --- | --- |
| **Mathématiques, physique, informatique** | Articles, cours, thèses | C'est le format habituel. Dans une [étude d'arXiv](https://arxiv.org/abs/1202.2638), une grande archive d'articles de recherche, plus de 87 % de ceux de mathématiques et d'informatique déposés jusqu'en 2011 étaient écrits en LaTeX. |
| **Ingénierie** | Rapports, cahiers des charges, manuels | Des tableaux et des figures numérotés, et des schémas techniques faits avec le même outil que le texte. |
| **Biologie, chimie, médecine** | Articles, thèses, comptes rendus | Beaucoup de revues acceptent LaTeX aussi bien que Word. Des extensions dessinent les molécules et écrivent les unités. |
| **Économie et statistiques** | Articles, analyses | Des équations, et des tableaux produits directement par R ou Python. |
| **Linguistique et sciences humaines** | Livres, thèses, éditions critiques | De nombreuses langues, de longues notes et de grandes bibliographies. [Language Science Press](https://langsci-press.org), par exemple, compose ses livres de linguistique en LaTeX. |
| **Enseignement** | Cours, exercices, examens | Le même exercice s'imprime avec ou sans son corrigé. |
| **Entreprise et administration** | Rapports, propositions, procédures | Une allure constante pour tous les documents, et des fichiers faciles à produire à partir de données. |
| **Édition et écriture personnelle** | Romans, essais, lettres, CV | Une typographie soignée, sans rien payer. |

Pour une note de deux pages ou un prospectus, LaTeX n'est pas nécessaire. Un traitement de texte suffit.

## Comment on l'utilise aujourd'hui

### Sur son ordinateur, avec une distribution

C'est la façon traditionnelle : on installe une distribution comme TeX Live ou MiKTeX, puis on écrit le code dans un éditeur comme TeXstudio ou Visual Studio Code. C'est complet et cela marche sans connexion. Une installation entière prend plusieurs gigaoctets, et il faut connaître les commandes.

### Dans un navigateur

Les services en ligne comme [Overleaf](https://www.overleaf.com) ne demandent aucune installation, et l'on peut écrire à plusieurs dans le même document. Vos fichiers sont sur leurs serveurs, et l'on écrit du code, ou l'on passe à un éditeur visuel.

### Avec un éditeur visuel

Un éditeur visuel montre le document et cache l'essentiel du code. C'est ce que fait OTex, et [LyX](https://www.lyx.org) propose depuis longtemps une autre approche de cette idée. OTex travaille directement dans les fichiers `.tex` : vous pouvez donc partager votre document avec quelqu'un qui écrit le code à la main.

### Sans l'écrire du tout

Beaucoup de logiciels produisent du LaTeX à votre place. Pandoc convertit les fichiers Markdown et Word, Jupyter exporte ses carnets, R Markdown et Quarto transforment des analyses en rapports.

## Partager un document LaTeX

- **Pour être lu :** envoyez le PDF. Il a la même allure partout.
- **Pour être modifié :** envoyez tout le dossier, avec le `.tex`, les images et le fichier `.bib`.
- **À une revue :** lisez ses consignes. Beaucoup fournissent un modèle, un fichier `.tex` que vous ouvrez et remplissez.

## Et si je n'ai jamais écrit de code ?

Vous pouvez l'utiliser. Avec OTex, vous choisissez un modèle et vous écrivez sur la page. Si la curiosité vous prend, le fichier `.tex` est là : ouvrez-le dans n'importe quel éditeur de texte pour voir comment il est fait.

**Ensuite :** [Quel éditeur LaTeX choisir ?](/fr/latex-editors)
