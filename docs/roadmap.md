---
description: "What is planned for OTex Editor, the free visual LaTeX editor: LaTeX code view, complex tables, theorems, Zotero, Word export, Linux and more."
outline: 2
---

<script setup>
import Feature from './.vitepress/theme/roadmap/Feature.vue'
import './.vitepress/theme/roadmap/roadmap.css'
</script>

# Roadmap

What is planned for OTex, version by version. The order can change, and there are no dates.

<div class="roadmap-path">

- [**0.1** Available now](/changelog)
- [**0.2** Print and reuse](#v0-2)
- [**0.3** Complex documents](#v0-3)
- [**0.4** Your other tools](#v0-4)
- [**1.0** Complete and reliable](#v1-0)
- [**Later** AI and plugins](#later)

</div>

## 0.2: print and reuse {#v0-2}

Everyday tasks, with less waiting.

<div class="roadmap-features">
<Feature drawing="print">

### Printing

Print the document straight from OTex, without exporting a PDF first.

</Feature>
<Feature drawing="template">

### Your own templates

Save a document as a template, with its title page and settings, and start the next one from it.

</Feature>
<Feature drawing="news">

### A “What's new” window

After an update, see what changed without leaving OTex.

</Feature>
<Feature drawing="speed">

### Faster long documents

Open, scroll and edit documents of several hundred pages with less waiting.

</Feature>
</div>

## 0.3: complex documents {#v0-3}

What scientific and technical documents need, and the code for those who want it.

<div class="roadmap-features">
<Feature drawing="code">

### LaTeX code view

See the code of the whole document and edit it. The page follows, and the other way round.

</Feature>
<Feature drawing="table">

### Complex tables

Edit tables with merged cells one cell at a time, even when they come from another editor.

</Feature>
<Feature drawing="theorem">

### Theorems and definitions

Insert theorems, definitions and proofs, numbered automatically.

</Feature>
<Feature drawing="figure">

### Figures in their final place

See each figure on the page where LaTeX will put it in the PDF.

</Feature>
</div>

## 0.4: your other tools {#v0-4}

OTex connects to what you already use.

<div class="roadmap-features">
<Feature drawing="zotero">

### Zotero

Pick a source from your Zotero library and cite it, without exporting a file.

</Feature>
<Feature drawing="word">

### Word export

Create a `.docx` for the people who ask for one.

</Feature>
<Feature drawing="github">

### GitHub

Send your document to a GitHub repository from OTex, to keep it safe or share it.

</Feature>
<Feature drawing="linux">

### Linux

Install OTex on Linux, as on Mac and Windows.

</Feature>
</div>

## 1.0: complete and reliable {#v1-0}

Version 1.0 comes when everything above is finished and works well every day. It has no date.

## After 1.0 {#later}

Two larger projects, once the editor itself is complete.

<div class="roadmap-features">
<Feature drawing="ai">

### AI mode

Connect ChatGPT or Claude to get help with a passage. You decide whether to use it.

</Feature>
<Feature drawing="plugins">

### Plugins

Install additions made by others, or write your own.

</Feature>
</div>

## Ideas {#ideas}

These have no version yet.

- **Version history**: go back to an earlier state of the document.
- **Glossary**: define terms and acronyms once, and list them at the end.
- **Code blocks**: show source code with its colors.
- **Two-column layout**: as in many scientific journals.
- **Focus mode**: only the page, and nothing around it.
- **Endnotes**: notes gathered at the end of the document.
- **Faster printing on Windows**: send the PDF itself to the printer, as on Mac, instead of one image per sheet.
- **Writing together**: several people in the same document. Much later, because it needs servers.

What is already done is in the [changelog](/changelog).

An idea, or something you miss? [Open an issue](https://github.com/igorleclerc/otex-editor/issues).
