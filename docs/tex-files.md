---
title: "Open and edit a .tex file"
description: "Open a .tex file and see its pages instead of its code. OTex rewrites only the passages you change."
---

# Open an existing .tex

Choose **File**, **Open**. OTex shows the document as pages, not as code, and works in your file.

## What happens to your file

- **What you do not touch stays the same.** OTex only rewrites the passages you change.
- **Chapters stay in their own files.** Text brought in with `\input` or `\include` is shown in place. When you edit it, OTex saves it in its own file.
- **Your settings stay.** The page, the fonts and the bibliography follow the start of your file.

## Diagrams, tables and other LaTeX

TikZ figures, charts and tables appear in the page. Click one to select it, and double-click it to edit its code.

The first time you open a document, its diagrams can take a few seconds. The bottom of the window says **Laying out pages and drawing diagrams…** until they are ready. OTex then keeps them for the next time.

## “Do you trust the author of this document?”

To draw diagrams and create the PDF, OTex runs the LaTeX commands of the file. A malicious document could use them to change files on your computer. OTex therefore asks once for each folder. Answer **Trust** only if you know where the document comes from. Otherwise, you can still read it and edit its text.

## Known limits

- The screen follows the PDF closely, but a line can fall on another page. LaTeX also moves some figures to a better place. The PDF is the reference.
- OTex creates PDFs with Tectonic, which includes BibTeX but not Biber. Most `biblatex` styles work. The ones that require Biber, such as `apa`, do not.
