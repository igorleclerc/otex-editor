import { Fragment, type Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { activeFootnote, backspaceFootnote, deleteBeforeFootnote, insertFootnote, leaveFootnote, nextFootnote, skipFootnote } from './footnote'
import { toLatex } from './latex'
import { countWords, getOutline } from './outline'
import { schema } from './schema'

const t = (text: string) => schema.text(text)
const note = (text = '') => schema.node('footnote', null, text ? t(text) : undefined)
const p = (...content: Node[]) => schema.node('paragraph', null, content)
const doc = (...blocks: Node[]) => schema.node('doc', null, blocks)
const at = (root: Node, pos: number) => {
  const state = EditorState.create({ doc: root })
  return state.apply(state.tr.setSelection(TextSelection.create(root, pos)))
}
const run = (state: EditorState, command: Command) => {
  let next = state
  command(state, (tr) => (next = state.apply(tr)))
  next.doc.check()
  return next
}

describe('notes de bas de page', () => {
  it('place le curseur dans la note, puis revient après son appel', () => {
    let state = run(at(doc(p(t('ab'))), 2), insertFootnote)
    expect(activeFootnote(state)?.pos).toBe(2)
    state = state.apply(state.tr.insertText('note'))
    state = run(state, leaveFootnote)
    state = state.apply(state.tr.insertText('X'))
    expect(state.doc.eq(doc(p(t('a'), note('note'), t('Xb'))))).toBe(true)
  })

  it("n'en met ni dans une légende, ni dans un tableau, ni dans une autre note", () => {
    const cell = schema.node('table_cell', null, t('a'))
    const table = schema.node('table_figure', null, [
      schema.node('caption', null, t('l')),
      schema.node('table', null, schema.node('table_row', null, cell)),
    ])
    expect(insertFootnote(at(doc(table), 2))).toBe(false)
    expect(insertFootnote(at(doc(table), 8))).toBe(false)
    expect(insertFootnote(at(doc(p(note('n'))), 3))).toBe(false)
  })

  it('demande deux appuis pour supprimer une note écrite, un seul pour une note vide', () => {
    const root = doc(p(t('a'), note('n'), t('b')))
    const state = run(at(root, 5), backspaceFootnote)
    expect((state.selection as NodeSelection).node.type.name).toBe('footnote')
    expect(run(at(root, 3), backspaceFootnote).doc.eq(root)).toBe(true)
    expect(backspaceFootnote(at(root, 3))).toBe(true)
    expect(deleteBeforeFootnote(at(root, 4))).toBe(true)
    expect(run(at(doc(p(t('a'), note())), 3), backspaceFootnote).doc.eq(doc(p(t('a'))))).toBe(true)
  })

  it("saute l'appel avec les flèches et passe d'une note à l'autre", () => {
    const root = doc(p(t('a'), note('n'), t('b'), note('m')))
    expect(run(at(root, 2), skipFootnote(1)).selection.from).toBe(5)
    expect(run(at(root, 5), skipFootnote(-1)).selection.from).toBe(2)
    expect(run(at(root, 3), nextFootnote).selection.from).toBe(7)
    expect(run(at(root, 7), nextFootnote).selection.from).toBe(3)
  })

  it('reste hors du plan et des titres du PDF', () => {
    const strong = schema.marks.strong.create()
    const root = doc(schema.node('heading', { level: 1 }, Fragment.from([t('Titre'), note('un mot')])), p(note('n').mark([strong])))
    expect(getOutline(root)[0].title).toBe('Titre')
    expect(countWords(root)).toBe(4)
    const { source } = toLatex(root)
    expect(source).toContain('\\chapter[{Titre}]{Titre\\footnote{un mot}}')
    expect(source).toContain('{}\\footnote{n}\\par')
  })
})
