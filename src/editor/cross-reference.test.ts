import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { setStyle } from './commands'
import { activeCrossReference, crossReferences, placeCrossReference, setCrossReferenceForm } from './cross-reference'
import { parseDocument, serializeDocument } from './file'
import { toLatex } from './latex'
import { schema } from './schema'
import { describe as describeTarget, listTargets, numberOf, targetsById, withWord } from './targets'

const h = (level: number, text: string, numbered = true) => schema.node('heading', { level, numbered }, schema.text(text))
const p = (text = '') => schema.node('paragraph', null, text ? schema.text(text) : [])
const figure = (caption = '', numbered = true) =>
  schema.node(
    'figure',
    { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 1, pixelHeight: 1, numbered },
    schema.node('caption', null, caption ? schema.text(caption) : []),
  )
const equation = (numbered = true) => schema.node('equation', { latex: 'x', numbered })

function start(...content: Node[]) {
  const doc = schema.node('doc', null, content)
  return EditorState.create({
    doc,
    selection: TextSelection.atEnd(doc),
    plugins: crossReferences({ goTo: () => {}, edit: () => {} }),
  })
}
const run = (state: EditorState, command: Command) => {
  let next = state
  command(state, (tr) => (next = state.apply(tr)))
  next.doc.check()
  return next
}

/** Ce qu'écrivent les renvois du document. */
function texts({ doc }: EditorState) {
  const targets = targetsById(doc)
  const found: string[] = []
  doc.descendants(({ type, attrs }) => {
    if (type.name !== 'cross_reference') return
    const target = targets.get(attrs.target)
    const text = describeTarget(target, attrs.form)
    found.push(
      !text ? '?' : text.shows === 'number' ? withWord(text.word, numberOf(target!)) : text.shows === 'title' ? text.title.textContent : text.word,
    )
  })
  return found
}

/** Un renvoi vers chaque élément du document, dans l'ordre. */
const referToAll = (state: EditorState) =>
  listTargets(state.doc).reduce((current, { pos }) => run(current, placeCrossReference(pos, 'label')), state)

describe('renvois', () => {
  it('nomme chaque cible par son type et son numéro', () => {
    const state = referToAll(start(h(1, 'A'), h(2, 'B'), figure('F'), equation(), p('voir')))
    expect(texts(state)).toEqual(['chapitre\u00a01', 'section\u00a01.1', 'figure\u00a01.1', 'équation\u00a0(1.1)'])
    expect(state.doc.lastChild!.textBetween(0, 5)).toBe('voir ')
  })

  it("suit sa cible quand l'ordre change, et le dit quand elle disparaît", () => {
    let state = referToAll(start(h(1, 'A'), figure('F'), p()))
    state = state.apply(state.tr.insert(0, [h(1, 'Avant'), h(1, 'Encore')]))
    expect(texts(state)).toEqual(['chapitre\u00a03', 'figure\u00a03.1'])
    const { pos } = listTargets(state.doc).find(({ kind }) => kind === 'figure')!
    state = state.apply(state.tr.delete(pos, pos + state.doc.nodeAt(pos)!.nodeSize))
    expect(texts(state)).toEqual(['chapitre\u00a03', '?'])
  })

  it('se rabat sur le titre sans numéro, et ne propose rien sans titre', () => {
    expect(texts(referToAll(start(h(1, 'Résumé', false), figure('', false), equation(false), p())))).toEqual(['Résumé', '?', '?'])
  })

  it('garde la cible quand elle est copiée, coupée en deux ou change de niveau', () => {
    let state = referToAll(start(h(1, 'Bonjour'), p()))
    const { id } = listTargets(state.doc)[0]
    const heading = state.doc.firstChild!
    state = state.apply(state.tr.insert(0, heading))
    expect(listTargets(state.doc).map((target) => target.id)).toEqual([null, id])
    state = state.apply(state.tr.split(heading.nodeSize + 4))
    expect(listTargets(state.doc).map((target) => target.id)).toEqual([null, id, null])
    state = state.apply(state.tr.setSelection(TextSelection.create(state.doc, heading.nodeSize + 2)))
    state = run(state, setStyle('heading2'))
    expect(texts(state)).toEqual(['section\u00a01.1'])
  })

  it('change de texte et de cible', () => {
    let state = run(start(h(1, 'A'), h(1, 'B'), p()), placeCrossReference(0, 'label'))
    state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, state.selection.from - 1)))
    state = run(state, setCrossReferenceForm('title'))
    expect(activeCrossReference(state)?.form).toBe('title')
    state = run(state, placeCrossReference(3, 'title'))
    expect(texts(state)).toEqual(['B'])
  })

  it('se relit depuis un fichier et refuse un nom de cible inventé', () => {
    const { doc } = referToAll(start(h(1, 'A'), equation(), p()))
    const json = serializeDocument(doc)
    expect(parseDocument(json).eq(doc)).toBe(true)
    const { id } = listTargets(doc)[0]
    expect(() => parseDocument(json.replaceAll(id!, String.raw`}\\input{x`))).toThrow()
  })

  it('laisse LaTeX compter, avec un lien vers la cible', () => {
    const { doc } = referToAll(start(h(1, 'A'), h(1, 'Résumé', false), figure('F'), equation(), p()))
    const { source } = toLatex(doc)
    const [a, b, c, d] = listTargets(doc).map(({ id }) => id)
    expect(source).toContain(`{A}\\label{${a}}`)
    expect(source).toContain(`\\phantomsection\\label{${b}}`)
    expect(source).toContain(`\\hyperref[${a}]{chapitre~\\ref*{${a}}}`)
    expect(source).toContain(`\\hyperref[${b}]{Résumé}`)
    expect(source).toContain(`\\hyperref[${c}]{figure~\\ref*{${c}}}`)
    expect(source).toContain(`\\hyperref[${d}]{équation~(\\ref*{${d}})}`)
  })
})
