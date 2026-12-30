---
description: "Where OTex keeps your .tex file, its images and its sources, how automatic saving works, and how to recover a document after a crash."
---

# Save and recover

## Where your document is

A document is an ordinary `.tex` file, which any LaTeX tool can read. OTex saves its images in an `images` folder and its sources in a `.bib` file, beside it. If you move the document, move these too.

## Automatic saving

To let OTex save whenever you pause, open the settings and turn on **Save automatically**. It is off by default, and it needs a document that you have already saved once.

## Save as a template

To start other documents from this one, choose **File**, **Save as template…**. Name the template, then choose what it keeps:

- **The whole document**: text, images and tables stay in place.
- **The headings, without the text**: the outline is ready, just write.
- **Only the title page and the settings**: the document starts with an empty page.

The font, margins, header, footer and citation style are always kept. Your document does not change.

Your templates are on the home screen, in **Templates**, under **My templates**. Click one to start a document. The **…** button lets you edit, rename or delete it.

A template made from a `.tex` file written elsewhere also takes the files that document uses, such as its chapters, images and styles. OTex then asks where to create the new document: choose an empty folder.

## After a crash

OTex keeps a backup copy while you write, even when automatic saving is off. If the application stops before you save, it offers to recover your document the next time it opens. Choose **Recover** to get your text back, or **Delete the copy** if you do not need it.
