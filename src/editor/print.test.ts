import { degrees, PDFDocument } from '@cantoo/pdf-lib'
import { describe, expect, test } from 'vitest'
import { pagesToPrint, parsePages, toSheets, type PrintChoice } from './print'
import { buildSheets } from './print-sheets'

describe('les pages écrites à la main', () => {
  test.each([
    ['1, 3-8', [1, 3, 4, 5, 6, 7, 8]],
    ['3–5;2', [2, 3, 4, 5]],
    ['4 - 5, 5, 5', [4, 5]],
    ['10-', [10, 11, 12]],
    ['11-40', [11, 12]],
    ['0, 50', []],
    ['', []],
    ['2,', [2]],
  ])('« %s »', (text, pages) => expect(parsePages(text, 12)).toEqual(pages))

  test.each(['a', '3-1', '-3', '1 2', '1-2-3'])('« %s » ne se comprend pas', (text) => expect(parsePages(text, 12)).toBeNull())
  test('un très grand nombre ne bloque pas', () => expect(parsePages('1-99999999999', 3)).toEqual([1, 2, 3]))
})

describe('le choix des pages', () => {
  const choice: PrintChoice = { which: 'all', current: 3, range: '1-2', withTitlePage: true }
  test('toutes', () => expect(pagesToPrint(choice, 4)).toEqual([1, 2, 3, 4]))
  test('sans la page de garde', () => expect(pagesToPrint({ ...choice, withTitlePage: false }, 4)).toEqual([2, 3, 4]))
  test('certaines, sans la page de garde', () => expect(pagesToPrint({ ...choice, which: 'some', withTitlePage: false }, 4)).toEqual([2]))
  test('la page affichée, même si le PDF est plus court que prévu', () => expect(pagesToPrint({ ...choice, which: 'current' }, 2)).toEqual([2]))
  test('la dernière feuille peut être à moitié vide', () => expect(toSheets([1, 2, 3], 2)).toEqual([[1, 2], [3]]))
})

describe('les feuilles envoyées à l’imprimante', () => {
  const A4: [number, number] = [595, 842]
  async function make(...pages: { size: [number, number]; turn?: number }[]) {
    const document = await PDFDocument.create()
    for (const { size, turn } of pages) {
      const page = document.addPage(size)
      page.drawText('Texte')
      if (turn) page.setRotation(degrees(turn))
    }
    return document.save()
  }
  /** La taille de chaque feuille, telle qu'elle sort. */
  async function sizes(data: Uint8Array) {
    return (await PDFDocument.load(data)).getPages().map((page) => {
      const { width, height } = page.getSize()
      return page.getRotation().angle % 180 ? [height, width] : [width, height]
    })
  }

  test('une page par feuille, dans l’ordre demandé', async () => {
    const data = await make({ size: A4 }, { size: A4 }, { size: A4 })
    expect(await sizes(await buildSheets(data, [[1], [3]], 1))).toEqual([A4, A4])
  })
  test('une page en largeur est couchée sur la feuille', async () => {
    const data = await make({ size: A4 }, { size: [842, 595] }, { size: A4, turn: 90 })
    expect(await sizes(await buildSheets(data, [[1], [2], [3]], 1))).toEqual([A4, A4, A4])
  })
  test('deux pages par feuille', async () => {
    const data = await make({ size: A4 }, { size: A4 }, { size: A4 })
    expect(await sizes(await buildSheets(data, [[1, 2], [3]], 2))).toEqual([A4, A4])
  })
  test('deux pages en largeur, l’une sous l’autre', async () => {
    const data = await make({ size: [842, 595] }, { size: [842, 595] })
    expect(await sizes(await buildSheets(data, [[1, 2]], 2))).toEqual([A4])
  })
})
