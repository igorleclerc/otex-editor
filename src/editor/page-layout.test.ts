import { describe, expect, it } from 'vitest'
import { measureProbe, probeLatex, type PdfPage, type PdfText } from './layout-probe'
import { layoutStyle, readLayout } from './page-layout'
import { pageNames } from './page-names'
import { schema } from './schema'
import { sheetOf } from './sheet'

const SETUP = `\\documentclass[11pt,a4paper]{article}
\\usepackage[french]{babel}
\\usepackage{XCharter}
\\usepackage[a4paper,margin=2.5cm]{geometry}
\\usepackage{setspace}\\setstretch{1.15}
\\usepackage{parskip}`

const guess = readLayout(SETUP, '11pt,a4paper', false, 'fr')

describe('la mise en page lue dans les réglages', () => {
  it('reprend la police, les marges et les espacements', () => {
    expect(guess).toMatchObject({ face: 'charter', indent: 0, isMeasured: false })
    // 2,5 cm de marge, sur une feuille de 21 cm.
    expect(guess.left).toBeCloseTo(88.6, 0)
    expect(guess.textWidth).toBeCloseTo(567, 0)
    expect(guess.text.line / guess.text.size).toBeCloseTo(1.428, 2)
    expect(guess.parSkip).toBeCloseTo(guess.text.line / 2, 1)
  })

  it('suit la classe quand le fichier ne règle rien', () => {
    const plain = readLayout('\\documentclass{article}', '', false, null)
    expect(plain).toMatchObject({ face: 'roman', parSkip: 0, firstIndent: 0 })
    expect(plain.indent).toBeGreaterThan(15)
    expect(plain.caption.end).toBe(': ')
  })

  it('distingue un réglage commenté', () => {
    expect(readLayout('%\\usepackage{XCharter}', '', false, null).face).toBe('roman')
  })
})

/** Des morceaux mesurés dans un vrai PDF du document d'essai. */
const at = (x: number, y: number, size: number, width: number, font: string, text: string): PdfText => ({ x, y, size, width, font: `ABCDEF+XCharter-${font}`, text })
const footer = (page: number) => [
  at(70.87, 40.98, 8.97, 126.7, 'Roman', 'Confidentiel, diffusion restreinte'),
  at(519.42, 40.98, 8.97, 5, 'Roman', String(page)),
]
const pages: PdfPage[] = [
  ['textwidth=455.24411pt', 'textheight=702.78308pt', 'paperwidth=597.50787pt', 'paperheight=845.04684pt', 'topskip=11.0pt', 'parskip=7.81996pt plus 2.0pt',
    'club=150', 'widow=150', 'footins=10.0pt plus 4.0pt minus 2.0pt', 'float=12.0pt plus 2.0pt minus 2.0pt', 'headrule=0pt', 'normal=10.95pt', 'normalline=15.63992pt',
  ].map((value, index) => at(70.87, 756 - 8 * index, 6, 80, 'Roman', `OTEX:${value}`)),
  [
    at(70.87, 760.06, 10.91, 34, 'Roman', 'OTEXA'), at(70.87, 736.69, 10.91, 34, 'Roman', 'OTEXB'), at(70.87, 721.11, 10.91, 34, 'Roman', 'OTEXC'),
    at(70.87, 674.37, 10.91, 35, 'Roman', 'OTEXG'),
    at(70.87, 635.38, 14.35, 8.3, 'Bold', '1'), at(93.55, 635.38, 14.35, 56.5, 'Bold', 'OTEXHb'), at(70.87, 607.73, 10.91, 37, 'Roman', 'OTEXIb'), ...footer(2),
  ],
  [at(70.87, 760.06, 10.91, 32, 'Roman', 'OTEXJ'), at(87.23, 736.69, 10.91, 56, 'Roman', '— OTEXKa'), at(103.59, 721.11, 10.91, 40, 'Roman', 'OTEXKx'), ...footer(3)],
  [
    at(70.87, 740.43, 10.91, 38, 'Roman', 'OTEXPa'), at(256.26, 721.92, 9.96, 44, 'Bold', 'TABLE 1 –'), at(303.13, 721.92, 9.96, 36, 'Roman', 'OTEXPb'), ...footer(4),
  ],
  [at(82.24, 92.85, 8.97, 44, 'Roman', '1. OTEXSa'), at(70.87, 81.89, 8.97, 32, 'Roman', 'OTEXSb'), ...footer(5)],
].map((texts) => ({ height: 841.89, texts }))

describe('la mise en page mesurée par LaTeX', () => {
  const layout = measureProbe(pages, guess, false)!

  it('garde les réglages du fichier dans le document d’essai', () => {
    expect(probeLatex(SETUP).startsWith(SETUP)).toBe(true)
  })

  it('reprend les distances réelles', () => {
    expect(layout.isMeasured).toBe(true)
    expect(layout.text.line).toBeCloseTo(15.58 * 1.25, 1)
    expect(layout.parSkip).toBeCloseTo(7.79 * 1.25, 1)
    expect(layout.headings[0]).toMatchObject({ bold: true, number: null })
    expect(layout.headings[0].before).toBeCloseTo(38.99 * 1.25, 1)
    expect(layout.headings[0].gap).toBeCloseTo(14.38 * 1.25, 1)
    expect(layout.bullets.markers![0]).toBe('—')
    expect(layout.bullets.indents[0]).toBeCloseTo(32.72 * 1.25, 1)
    expect(layout.note).toMatchObject({ isRaised: false })
    expect(layout.note.indent).toBeCloseTo(11.37 * 1.25, 1)
  })

  it('écrit les légendes et le pied de page comme le PDF', () => {
    expect(layout.caption).toMatchObject({ table: 'Table', smallCaps: true, bold: true, end: ' – ' })
    expect(layout.bands.content.footer).toEqual([{ show: 'text', text: 'Confidentiel, diffusion restreinte' }, { show: 'none' }, { show: 'page' }])
  })

  it('place la première ligne à la hauteur du PDF', () => {
    const sheet = sheetOf({ layout })
    expect(sheet.top + layout.text.line / 2 + 0.3635 * layout.text.size).toBeCloseTo((841.89 - 760.06) * 1.25, 0)
    expect(layoutStyle(layout)).not.toMatch(/NaN|undefined/)
  })

  it('garde les valeurs déduites si le document d’essai a échoué', () => {
    expect(measureProbe([], guess, false)).toBeNull()
  })
})

describe('les numéros de page', () => {
  const doc = (layout: unknown, ...blocks: string[]) =>
    schema.node('doc', { layout }, blocks.map((latex) => schema.node('latex_block', null, [schema.text(latex)])))
  const labels = (node: ReturnType<typeof doc>, pages: number) => {
    const starts: number[] = []
    node.forEach((_, pos) => starts.push(pos))
    return pageNames(node, (pos) => starts.indexOf(pos) + 1, pages).map(({ label, isBare }) => (isBare ? `(${label})` : label))
  }

  it('repartent de 1 après la page de garde', () => {
    expect(labels(doc(guess, '\\begin{titlepage}a\\end{titlepage}', 'b'), 3)).toEqual(['(1)', '1', '2'])
  })

  it('suivent les chiffres romains et les numéros imposés', () => {
    expect(labels(doc(guess, '\\pagenumbering{roman}', 'b', '\\pagenumbering{arabic}', '\\setcounter{page}{9}'), 5)).toEqual(['i', 'ii', '1', '9', '10'])
  })

  it('comptent simplement dans un document créé par OTex', () => {
    expect(labels(doc(null, '\\begin{titlepage}a\\end{titlepage}'), 2)).toEqual(['1', '2'])
  })
})
