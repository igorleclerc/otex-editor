---
description: "Report a problem, run OTex Editor from its source code or improve its documentation. OTex is an open source LaTeX editor."
---

# Contributing

OTex is free software, and its code is [on GitHub](https://github.com/igorleclerc/otex-editor).

## Report a problem

[Open an issue](https://github.com/igorleclerc/otex-editor/issues). Say what you did, what you expected and what happened. If a `.tex` file is shown badly, add the smallest piece of it that shows the problem. Issues are public: do not attach a confidential document.

## Run OTex from its source code

You need Rust 1.94 or newer, Node.js 22 or newer, and the [Tauri prerequisites](https://tauri.app/start/prerequisites/) for your system.

```sh
git clone https://github.com/igorleclerc/otex-editor
cd otex-editor
npm install
npm run tauri dev
```

The first run downloads the LaTeX engine and its packages. Allow a few minutes.

The [README](https://github.com/igorleclerc/otex-editor#readme) describes the structure of the code and the other commands.

## Improve this documentation

Each page has a link at the bottom to suggest a change. The pages are in `docs` in English, and in `docs/fr` in French. To see the site on your computer:

```sh
cd docs
npm install
npm run dev
```
