import { describe, expect, it } from 'vitest'
import { cleanBands, DEFAULT_BANDS, EMPTY_BAND, fitTitle, hasPageNumbers, slotShare, slotText, togglePageNumbers, type Bands } from './bands'
import { sheetOf } from './sheet'

const bands = (changes: Partial<Bands>): Bands => ({ ...DEFAULT_BANDS, ...changes })

describe('en-tête et pied de page', () => {
  it('retire les numéros où qu’ils soient, puis les remet en bas au centre', () => {
    const custom = bands({
      header: [{ show: 'title' }, { show: 'none' }, { show: 'page' }],
      footer: [{ show: 'text', text: 'a' }, { show: 'none' }, { show: 'pages' }],
    })
    const without = togglePageNumbers(custom)
    expect(hasPageNumbers(without)).toBe(false)
    expect(without.header[0].show).toBe('title')
    expect(togglePageNumbers(without).footer).toEqual([{ show: 'text', text: 'a' }, { show: 'page' }, { show: 'none' }])
  })

  it('oublie un texte libre vide', () => {
    const { header } = cleanBands(bands({ header: [{ show: 'text', text: '  ' }, { show: 'text', text: ' a  b ' }, { show: 'title', text: 'x' }] }))
    expect(header).toEqual([{ show: 'none' }, { show: 'text', text: 'a b' }, { show: 'title' }])
  })

  it('partage la ligne et coupe les titres trop longs', () => {
    expect(slotShare(DEFAULT_BANDS.footer)).toBe(1)
    expect(slotShare(EMPTY_BAND)).toBe(1)
    expect(slotShare([{ show: 'title' }, { show: 'none' }, { show: 'page' }])).toBe(0.48)
    expect(slotShare([{ show: 'title' }, { show: 'page' }, { show: 'none' }])).toBe(0.32)
    expect(fitTitle('Un titre  court', 1, 566, 13)).toBe('Un titre court')
    expect(fitTitle('Un titre assez long', 1, 60, 10)).toBe('Un titre as…')
  })

  it('écrit la page et le total', () => {
    expect(slotText({ show: 'pages' }, { title: '', chapter: '', page: 2, pages: 5 }, 'fr')).toBe('Page 2 sur 5')
  })
})

describe('feuille', () => {
  it('mesure chaque format dans les deux sens', () => {
    expect(sheetOf({})).toMatchObject({ width: 744, height: 1052, margin: 89, textWidth: 566 })
    expect(sheetOf({ sheet: { format: 'a5', margins: 'narrow', orientation: 'landscape' } }).mm).toEqual({ width: 210, height: 148, margin: 12 })
  })
})
