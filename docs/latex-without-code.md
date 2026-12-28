---
title: Write LaTeX without code
description: Make a LaTeX document without knowing the commands. Headings, equations, tables and citations are written on the page, and the app writes the .tex file.
---

# Write LaTeX without code

You can make a LaTeX document without learning a single command. A visual LaTeX editor, also called WYSIWYG for “what you see is what you get”, shows the page and writes the code for you.

## The same thing, written twice

Here is a small table in LaTeX code:

```latex
\begin{table}[h]
  \centering
  \begin{tabular}{lr}
    \hline
    City & Rain (mm) \\
    \hline
    Brest & 1210 \\
    Marseille & 515 \\
    \hline
  \end{tabular}
  \caption{Rain in a year}
\end{table}
```

In OTex, you choose **Table**, pick three rows and two columns, and type in the cells. The file contains the same kind of code, but you do not have to write it.

![A report open in OTex: the page in the center, the outline on the left, the properties on the right](/shots/writing.webp)

## What you do instead of typing commands

| In LaTeX code | In OTex |
| --- | --- |
| `\section{…}` | Click **Heading 1** |
| `\begin{itemize}` | Click the bulleted list |
| `\frac{a}{b}` | Type `a/b` in the [equation editor](/equations) |
| `\includegraphics{…}` | [Drop the image](/images-and-tables) on the page |
| `\cite{…}` | Choose the source in [a list](/citations) |
| `\ref{…}` | Choose the figure or the section to refer to |
| `\tableofcontents` | **Insert**, then the table of contents |

## What you keep from LaTeX

- **The typography.** The PDF is made by a real LaTeX engine.
- **The numbering.** Sections, figures, equations and references stay right when the document changes.
- **The file.** OTex writes an ordinary `.tex`. A colleague can continue it in another editor, and you can [open theirs](/tex-files).

## When code is still useful

Some things have no button. A TikZ diagram appears in the page, but you change it through its code: double-click it. The same goes for complex tables that come from another editor. To follow the exact template of a journal, open its `.tex` file in OTex and write in it.

## Start

1. [Install OTex](/install). It is free, on Mac and Windows.
2. Choose a template on the home screen.
3. Write, then click **PDF preview**.

[Your first document](/first-document) shows these steps in detail. Still hesitating between several tools? [Compare LaTeX editors](/latex-editors).
