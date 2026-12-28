---
description: "Where OTex keeps your .tex file, its images and its sources, how automatic saving works, and how to recover a document after a crash."
---

# Save and recover

## Where your document is

A document is an ordinary `.tex` file, which any LaTeX tool can read. OTex saves its images in an `images` folder and its sources in a `.bib` file, beside it. If you move the document, move these too.

## Automatic saving

To let OTex save whenever you pause, open the settings and turn on **Save automatically**. It is off by default, and it needs a document that you have already saved once.

## After a crash

OTex keeps a backup copy while you write, even when automatic saving is off. If the application stops before you save, it offers to recover your document the next time it opens. Choose **Recover** to get your text back, or **Delete the copy** if you do not need it.
