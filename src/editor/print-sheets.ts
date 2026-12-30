import { degrees, PDFDocument, PDFName, type PDFPage } from '@cantoo/pdf-lib'

interface Slot {
  x: number
  y: number
  width: number
  height: number
}

const turnOf = (page: PDFPage) => ((page.getRotation().angle % 360) + 360) % 360

/** La taille de la page telle qu'on la voit, une fois tournée. */
function sizeOf(page: PDFPage) {
  const { width, height } = page.getMediaBox()
  return turnOf(page) % 180 ? { width: height, height: width } : { width, height }
}

/**
 * Le PDF à envoyer à l'imprimante : les pages choisies, une ou deux par feuille.
 * Toutes les feuilles sont en hauteur, comme le papier dans l'imprimante. Ce qui est en largeur y est couché.
 */
export async function buildSheets(data: Uint8Array, sheets: number[][], perSheet: number): Promise<Uint8Array<ArrayBuffer>> {
  const source = await PDFDocument.load(data, { updateMetadata: false })
  const pages = source.getPages()
  // Les liens ne servent à rien sur le papier, et certains systèmes imprimeraient leur cadre.
  for (const page of pages) page.node.delete(PDFName.of('Annots'))
  const result = await PDFDocument.create()

  if (perSheet === 1) {
    for (const page of await result.copyPages(source, sheets.flat().map((number) => number - 1))) {
      const { width, height } = sizeOf(page)
      if (width > height) page.setRotation(degrees((turnOf(page) + 90) % 360))
      result.addPage(page)
    }
  } else {
    const first = sizeOf(pages[sheets[0][0] - 1])
    const [short, long] = [Math.min(first.width, first.height), Math.max(first.width, first.height)]
    // Deux pages en hauteur se posent côte à côte ; deux pages en largeur, l'une sous l'autre.
    const isStacked = first.width > first.height
    for (const numbers of sheets) {
      const sheet = result.addPage(isStacked ? [short, long] : [long, short])
      if (!isStacked) sheet.setRotation(degrees(90))
      for (const [i, number] of numbers.entries()) {
        const slot = isStacked
          ? { x: 0, y: i ? 0 : long / 2, width: short, height: long / 2 }
          : { x: i ? long / 2 : 0, y: 0, width: long / 2, height: short }
        await place(result, sheet, pages[number - 1], slot)
      }
    }
  }
  return new Uint8Array(await result.save())
}

/** Dessine une page au milieu de sa place, aussi grande que possible. */
async function place(result: PDFDocument, sheet: PDFPage, page: PDFPage, slot: Slot) {
  const seen = sizeOf(page)
  const scale = Math.min(slot.width / seen.width, slot.height / seen.height)
  const [width, height] = [seen.width * scale, seen.height * scale]
  const x = slot.x + (slot.width - width) / 2
  const y = slot.y + (slot.height - height) / 2
  const turn = turnOf(page)
  // Une page copiée perd sa rotation : on la refait autour de son coin.
  const corner = { 0: [x, y], 90: [x, y + height], 180: [x + width, y + height], 270: [x + width, y] }[turn] ?? [x, y]
  sheet.drawPage(await result.embedPage(page), { x: corner[0], y: corner[1], xScale: scale, yScale: scale, rotate: degrees(-turn) })
}
