---
title: Which LaTeX editor should you choose?
description: Overleaf, TeXstudio, Texmaker, LyX or OTex? What each LaTeX editor does well, what it asks of you, and which one suits your work.
---

# Which LaTeX editor should you choose?

A LaTeX editor is the application in which you write a LaTeX document and turn it into a PDF. The good ones are very different from each other. Two questions are enough to narrow the choice: do you want to write code, and do you want to work in a browser or on your computer?

::: info Who is writing
We make OTex, one of the editors on this page. We list its limits like those of the others. Facts checked in December 2026.
:::

## The short answer

- **You want to write on the page, without code:** OTex, or LyX.
- **You write with other people at the same time:** Overleaf.
- **You know LaTeX and want full control of the code:** TeXstudio or Texmaker.
- **You use Linux:** TeXstudio, Texmaker or LyX. OTex has no Linux installer yet.

## Side by side

| Editor | How you write | Where it runs | LaTeX to install separately |
| --- | --- | --- | --- |
| **OTex** | On the page | Mac, Windows | No |
| **Overleaf** | Code, or a visual editor | Browser | No |
| **TeXstudio** | Code | Mac, Windows, Linux | Yes |
| **Texmaker** | Code | Mac, Windows, Linux | Yes |
| **LyX** | A structured view | Mac, Windows, Linux | Yes |

All five can be used for free. Overleaf also has paid plans.

## Overleaf

[Overleaf](https://www.overleaf.com) runs in the browser, so there is nothing to install. Several people can write in the same document, and it has a large gallery of templates. You can write the code or switch to its visual editor.

Your documents are stored online, and you need a connection for anything longer than a short interruption. The free plan allows [one collaborator per project](https://docs.overleaf.com/getting-started/creating-an-account/getting-started-faq).

## TeXstudio and Texmaker

[TeXstudio](https://www.texstudio.org) and [Texmaker](https://www.xm1math.net/texmaker/) are two free code editors. TeXstudio began as a version of Texmaker, and the two still look alike. They complete commands, check spelling and show the PDF beside the code.

They suit people who know LaTeX, or want to learn it. You first install a distribution, such as TeX Live or MiKTeX.

## LyX

[LyX](https://www.lyx.org) is the oldest visual editor of this list, and it is free software. You see titles, lists and equations instead of code, but not the final page: LyX shows the structure, and the PDF shows the layout.

It saves documents in its own `.lyx` format. It imports and exports `.tex` files, but a complex file can lose something in the conversion.

## OTex

OTex shows the page as it will be printed, and you write on it. It works directly in `.tex` files, so there is no conversion: what you do not touch stays as it was. The LaTeX engine is included, and your documents stay on your computer.

It is also the youngest editor here, and it has limits:

- it is still in its 0.x versions, so keep a copy of important documents;
- there is no Linux installer yet;
- two people cannot write in the same document at the same time;
- you can edit the code of an equation, a table or a diagram, but there is no view of the whole code yet;
- `biblatex` styles that require Biber do not work.

## Try before you choose

A `.tex` file is not tied to one editor. You can start a document in OTex, open it in TeXstudio, and send it to someone who uses Overleaf. Trying costs you only a few minutes.

**Next:** [Install OTex](/install), or read how to [write LaTeX without code](/latex-without-code).
