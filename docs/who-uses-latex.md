---
description: "Science, engineering, humanities, business, publishing: who writes in LaTeX, with which tools, and how to share a document."
---

# Who uses LaTeX, and how?

LaTeX is best known among scientists, but it suits any document that is long, structured or full of references.

## By field

| Field | What people write | Why LaTeX |
| --- | --- | --- |
| **Mathematics, physics, computer science** | Articles, lecture notes, theses | It is the usual format. In a [study of arXiv](https://arxiv.org/abs/1202.2638), a large archive of research papers, over 87% of those in mathematics and computer science up to 2011 were written in LaTeX. |
| **Engineering** | Reports, specifications, manuals | Numbered tables and figures, and technical drawings made with the same tool as the text. |
| **Biology, chemistry, medicine** | Articles, theses, lab reports | Many journals accept LaTeX as well as Word. Packages draw molecules and write units. |
| **Economics and statistics** | Articles, analyses | Equations, and tables produced directly by R or Python. |
| **Linguistics and humanities** | Books, theses, critical editions | Many languages, long notes and large bibliographies. [Language Science Press](https://langsci-press.org), for example, typesets its linguistics books in LaTeX. |
| **Teaching** | Courses, exercises, exams | The same exercise can be printed with or without its solution. |
| **Business and administration** | Reports, proposals, procedures | A constant look across all documents, and files that are easy to generate from data. |
| **Publishing and personal writing** | Novels, essays, letters, CVs | Careful typography, at no cost. |

If you are writing a two-page note or a flyer, you do not need LaTeX. A word processor is enough.

## How people use it today

### On their computer, with a distribution

The traditional way: install a distribution such as TeX Live or MiKTeX, then write the code in an editor such as TeXstudio or Visual Studio Code. It is complete and works offline. You need several gigabytes for a full installation, and you need to know the commands.

### In a browser

Online services such as [Overleaf](https://www.overleaf.com) need no installation, and several people can write the same document. Your files are on their servers. You write code, or switch to a visual editor.

### With a visual editor

A visual editor shows the document and hides most of the code. This is what OTex does, and [LyX](https://www.lyx.org) has long offered another take on the idea. OTex works directly in `.tex` files, so you can still share your document with someone who writes the code by hand.

### Without writing it at all

Many programs produce LaTeX for you. Pandoc converts Markdown and Word files, Jupyter exports notebooks, and R Markdown and Quarto turn analyses into reports.

## Share a LaTeX document

- **To be read:** send the PDF. It looks the same everywhere.
- **To be edited:** send the whole folder, with the `.tex`, the images and the `.bib` file.
- **To a journal:** check its instructions. Many provide a template, a `.tex` file that you open and fill in.

## Can I use it if I have never written code?

Yes. With OTex, you choose a template and write on the page. If you become curious, the `.tex` file is there: open it in any text editor to see how it is made.

**Next:** [Which LaTeX editor should you choose?](/latex-editors)
