import { describe, expect, it } from 'vitest'
import { parseDocument, serializeDocument } from './file'
import { toLatex } from './latex'
import { schema } from './schema'
import { cleanTitlePage, composeTitlePage, KIND_GROUPS, KINDS, LAYOUTS, newTitlePage, type Item, type TitlePage, type TitlePageLayout } from './title-page'

const logo = { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 400, pixelHeight: 100 }
const page = (changes: Partial<TitlePage> = {}): TitlePage => ({ ...newTitlePage(new Date(2027, 0, 5)), ...changes })
const textsOf = (items: Item[]): string[] =>
  items.flatMap((item) =>
    item.type === 'text' ? [item.text] : item.type === 'row' ? [item.label, item.value] : item.type === 'band' ? textsOf(item.items) : [],
  )
const texts = (value: TitlePage, samples = false) => textsOf(composeTitlePage(value, 89, samples))
const documentWith = (titlePage: TitlePage | null) => schema.node('doc', { titlePage }, schema.node('paragraph', null, schema.text('Texte')))

describe('page de garde', () => {
  it("propose l'année universitaire en cours", () => {
    expect(page().fields.year).toBe('2026–2027')
    expect(newTitlePage(new Date(2027, 8, 1)).fields.year).toBe('2027–2028')
  })

  it("n'imprime pas les champs vides, ni ce qui les accompagne", () => {
    expect(texts(page({ kind: 'thesis', fields: { title: 'T', supervisor: ' ' } }))).toEqual(['T'])
    expect(texts(page({ kind: 'thesis', fields: { title: 'T', author: 'A', supervisor: 'S' } }))).toEqual([
      'T',
      'Présenté par',
      'A',
      'Sous la direction de S',
    ])
  })

  it('montre chaque champ dans toutes les présentations', () => {
    for (const layout of Object.keys(LAYOUTS) as TitlePageLayout[]) {
      for (const kind of Object.keys(KINDS) as (keyof typeof KINDS)[]) {
        const shown = texts(page({ kind, layout, fields: {} }), true).join('\n')
        for (const { example } of KINDS[kind].fields) expect(shown).toContain(`[${example}]`)
      }
    }
  })

  it('range chaque type dans un groupe', () => {
    expect(new Set(KIND_GROUPS.flatMap(([, kinds]) => kinds))).toEqual(new Set(Object.keys(KINDS)))
  })

  it('ne garde que les champs du type choisi', () => {
    const cleaned = cleanTitlePage(page({ kind: 'document', fields: { title: ' T ', company: 'C', year: '2026', author: '' } }))
    expect(cleaned.fields).toEqual({ title: 'T' })
  })

  it('se relit depuis un fichier et refuse une page abîmée', () => {
    const doc = documentWith(cleanTitlePage(page({ fields: { title: 'T' }, logos: [logo] })))
    const json = serializeDocument(doc)
    expect(parseDocument(json).eq(doc)).toBe(true)
    for (const [from, to] of [
      ['"kind": "document"', '"kind": "toString"'],
      ['"title": "T"', '"title": 3'],
      ['"title": "T"', '"autre": "T"'],
      ['data:image/png', 'https://exemple.fr/png'],
      ['"color": "1F3A5F"', '"color": "red}"'],
      ['"logoHeight": 70', '"logoHeight": 9000'],
    ]) {
      expect(json).toContain(from)
      expect(() => parseDocument(json.replace(from, to))).toThrow()
    }
  })

  it('protège le texte dans le PDF et joint les logos', () => {
    const { source, images } = toLatex(documentWith(page({ fields: { title: '100 % \\input{x}', author: 'A & B' }, logos: [logo] })))
    expect(source).toContain('100 \\% \\textbackslash{}input\\{x\\}')
    expect(source).toContain('pdfauthor={A \\& B}')
    expect(images).toHaveLength(1)
    expect(toLatex(documentWith(null)).source).not.toContain('\\vbox to\\textheight')
  })
})
