import { describe, expect, it } from 'vitest'
import { changeBetween, isOnlyText } from './doc-change'
import { schema } from './schema'

const { nodes } = schema
const p = (text: string) => nodes.paragraph.create(null, text ? schema.text(text) : null)
const [a, b, c] = [p('a'), p('bb'), p('ccc')]
const title = nodes.heading.create({ level: 1 }, schema.text('t'))
const doc = (...blocks: (typeof a)[]) => nodes.doc.create(null, blocks)

describe('ce qui change dans un document', () => {
  it('trouve les éléments modifiés, ajoutés et retirés', () => {
    expect(changeBetween(doc(a, b, c), doc(a, p('bbb'), c))).toMatchObject({ from: 3, oldTo: 7, newTo: 8 })
    expect(changeBetween(doc(a, c), doc(a, b, c))).toMatchObject({ from: 3, oldTo: 3, newTo: 7, before: [], after: [b] })
    expect(changeBetween(doc(a, b, c), doc(a, c))).toMatchObject({ from: 3, oldTo: 7, newTo: 3, before: [b], after: [] })
    expect(changeBetween(doc(a, b), doc(a, b))).toMatchObject({ before: [], after: [] })
    // Le même élément répété ne doit pas être compté deux fois.
    expect(changeBetween(doc(a, a), doc(a, a, a))).toMatchObject({ from: 6, oldTo: 6, newTo: 9 })
  })

  it('distingue le texte de ce qui porte un numéro', () => {
    const note = nodes.paragraph.create(null, nodes.footnote.create(null, schema.text('n')))
    expect(isOnlyText(changeBetween(doc(a, b), doc(a, c)))).toBe(true)
    for (const other of [title, note, nodes.equation.create({ latex: 'x' })]) {
      expect(isOnlyText(changeBetween(doc(a, b), doc(a, other)))).toBe(false)
      expect(isOnlyText(changeBetween(doc(a, other), doc(a, b)))).toBe(false)
    }
    // Écrire à côté d'une note ne la change pas.
    const beside = nodes.paragraph.create(null, [schema.text('x'), note.firstChild!])
    expect(isOnlyText(changeBetween(doc(a, note), doc(a, beside)))).toBe(true)
  })
})
