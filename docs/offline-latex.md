---
title: Use LaTeX offline, with nothing else to install
description: An offline LaTeX editor with the engine included. Write and create the PDF on your computer, without TeX Live or MiKTeX and without an account.
---

# Use LaTeX offline, with nothing else to install

To use LaTeX on a computer, you usually install two things: a distribution, which contains LaTeX itself, then an editor. OTex contains both. Once the application is installed, you can write and create PDFs without a connection.

## Three ways to use LaTeX

| | Distribution and editor | Online service | OTex |
| --- | --- | --- | --- |
| **To install** | Two programs, up to several gigabytes | Nothing | One application |
| **Without a connection** | Yes | Very little | Yes |
| **Your files** | On your computer | On a server | On your computer |
| **Account** | No | Yes | No |
| **LaTeX packages** | All of them, with a full installation | Almost all | The most common ones, the others on demand |

## What works without a connection

- Writing, with equations, tables, images and citations.
- Creating the PDF of any document made with OTex.
- Checking the spelling, in English and French.
- Opening a `.tex` written elsewhere, if its packages are included or already downloaded.

## What needs a connection

- **A rarer package.** OTex downloads it the first time a document asks for it, then keeps it.
- **A source found from its DOI or ISBN.** You can also type it by hand, or import a `.bib` file.
- **Updates** of OTex.

::: tip Before you leave
If you take a document written elsewhere on a trip, open it and create its PDF once while you are connected. OTex then has what it needs.
:::

## If you already have TeX Live or MiKTeX

Keep it. OTex does not use it and does not change it. It creates PDFs with [Tectonic](https://tectonic-typesetting.github.io), a modern LaTeX engine. A full distribution remains the better choice if you need Biber or a particular engine such as LuaLaTeX.

**Next:** [Install OTex](/install), or [compare LaTeX editors](/latex-editors).
