---
title: "Create a PDF from LaTeX"
description: "Preview and export the PDF of a LaTeX document, without a connection, and find out what to do if it does not appear."
---

# Create the PDF

Click **PDF preview** at the top right. OTex creates the PDF and shows it in place of the document. **Back to document** returns to your text.

![The PDF preview, with small pages on the left](/shots/pdf.webp)

Click **Export as PDF** to save it.

## Print

From version 0.2, choose **Print…** in the **File** menu, or press <kbd>Ctrl</kbd> <kbd>P</kbd> (<kbd>⌘</kbd> <kbd>P</kbd> on Mac). The **Print** button in the PDF preview opens the same window.

1. Choose the pages: all of them, the one you are looking at, or some of them, such as `1, 3-8`. The numbers are those of the PDF, where the title page comes first.
2. Clear **Print the title page** if you don't want it.
3. Choose one or two pages per sheet. The preview shows each sheet.
4. Click **Print…**. Your system's window opens, with the printer, copies, color and double-sided printing.

## Without a connection

The LaTeX engine, Tectonic, comes with OTex, along with the most common LaTeX packages. The PDF of a document created by OTex never needs a connection.

A `.tex` written elsewhere can use a rarer package. OTex downloads it the first time, then keeps it, including after an update.

## If the PDF does not appear

OTex says what stopped the engine, with the line of the file when it knows it. The usual causes are:

- a command from a package that the file does not load;
- a rare package, and no connection to download it;
- an exported PDF still open in another program, on Windows. Close it, then export again.
