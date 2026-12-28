---
description: "What LaTeX is, explained simply: what it is for, what it does well, what is harder, and the words you will meet."
---

# What is LaTeX?

LaTeX is a system for making documents. You write the text and say what each part is: a title, a section, a figure, a quotation. LaTeX then lays out the pages, numbers everything and creates the PDF.

It is pronounced “lah-tek” or “lay-tek”. It is free, and it works on every system.

## The idea: say what it is, not how it looks

In a word processor, you often shape the text by hand: this title in 16 points, that space a little larger. In LaTeX, you write “this is a section title”. The style of the document decides on its size, its font and the space around it.

This has a practical effect. When you change the style, the whole document follows, and two titles of the same level always look the same.

A LaTeX file is plain text, with commands that start with a backslash:

```latex
\documentclass{article}
\begin{document}

\section{The period of a pendulum}

A pendulum swings with a period that depends on its length:

\begin{equation}
  T = 2\pi \sqrt{\frac{L}{g}}
\end{equation}

\end{document}
```

LaTeX reads this file and creates a PDF. The section gets its number, and so does the equation.

## What it does well

- **Long documents.** A thesis of 300 pages stays as easy to handle as a letter. Each chapter can have its own file.
- **Numbers and references.** Sections, figures, tables and equations number themselves. “See figure 12” stays right when you add a figure before it.
- **Mathematics.** Equations are what made LaTeX known, and they remain its great strength.
- **Bibliographies.** You keep your sources in one file. LaTeX writes the citations and the list in the style you ask for.
- **Typography.** LaTeX chooses the line breaks of a paragraph as a whole, hyphenates words and spaces letters with care. This is why its pages are pleasant to read.
- **Files that last.** A `.tex` file is text. Any computer can open it, and it does not depend on one company or one program.

## What is harder

- **You have to learn the commands.** The first hours are slow, and a table can take twenty lines.
- **You do not see the result while you type.** You write code, create the PDF, look at it, then go back.
- **Errors are hard to read.** One missing brace can stop the whole document, with a message that does not say where.
- **Free layouts are not its strength.** For a poster or a magazine page where each element is placed by hand, a layout program is a better choice.

::: tip This is why OTex exists
OTex keeps the quality and the files of LaTeX, and removes the code. You write on the page, and OTex writes the LaTeX. [Write your first document](/first-document).
:::

## A short history

- **1977:** the mathematician and computer scientist Donald Knuth is unhappy with the printing of his books. He starts to write his own typesetting program, TeX.
- **Early 1980s:** Leslie Lamport builds LaTeX on top of TeX. TeX places letters on a page, and LaTeX adds the commands for sections, figures and references.
- **1994:** LaTeX 2ε is released. It is still the LaTeX that people use today.
- **Today:** a team of volunteers, the [LaTeX Project](https://www.latex-project.org), maintains it. Thousands of packages, written by users, add what it does not do by itself.

## The words you will meet

| Word | Meaning |
| --- | --- |
| **TeX** | The program under LaTeX, which places every letter. |
| **Class** | The kind of document: `article`, `report`, `book`, `letter`. |
| **Package** | An extension: `tikz` draws diagrams, `biblatex` handles sources. |
| **Preamble** | The start of the file, before `\begin{document}`, where the settings are. |
| **Compile** | Turn the `.tex` file into a PDF. |
| **Distribution** | LaTeX with its packages, ready to install: TeX Live, MiKTeX, MacTeX. OTex does not need one. |

**Next:** [Who uses LaTeX, and how?](/who-uses-latex)
