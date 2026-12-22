import type { Node } from 'prosemirror-model'
import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { activeContents, insertContents, setContentsDepth } from './contents'
import { parseDocument, serializeDocument } from './file'
import { listEntries } from './outline'
import { schema } from './schema'

const h = (level: number, text: string, numbered = true) => schema.node('heading', { level, numbered }, schema.text(text))
const p = (text = '') => schema.node('paragraph', null, text ? schema.text(text) : [])
const figure = (caption: string, numbered = true) =>
  schema.node(
    'figure',
    { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 1, pixelHeight: 1, numbered },
    schema.node('caption', null, schema.text(caption)),
  )

function start(...content: Node[]) {
  const doc = schema.node('doc', null, content)
  return EditorState.create({ doc, selection: TextSelection.atEnd(doc) })
}
const run = (state: EditorState, ...commands: Command[]) =>
  commands.reduce((current, command) => {
    let next = current
    command(current, (tr) => (next = current.apply(tr)))
    next.doc.check()
    return next
  }, state)
const typesOf = ({ doc }: EditorState) => doc.children.map(({ type }) => type.name)
const titlesOf = ({ doc }: EditorState, depth = 3) =>
  listEntries(doc, 'headings', depth).map(({ number, title }) => `${number} ${title.textContent}`.trim())

describe('table des matières', () => {
  it('va au début du document, sur sa propre page, et ne se contient pas', () => {
    const state = run(start(h(1, 'A'), h(2, 'B'), h(3, 'C'), h(1, 'Fin', false), p('x')), insertContents('headings'))
    expect(typesOf(state).slice(0, 4)).toEqual(['heading', 'contents', 'page_break', 'heading'])
    expect(activeContents(state)).toEqual({ kind: 'headings', depth: 3 })
    expect(titlesOf(state)).toEqual(['1 A', '1.1 B', '1.1.1 C', 'Fin'])
    expect(titlesOf(state, 1)).toEqual(['1 A', 'Fin'])
    expect(activeContents(run(state, setContentsDepth(2)))?.depth).toBe(2)
    expect(parseDocument(serializeDocument(state.doc)).eq(state.doc)).toBe(true)
  })

  it('prend la place du paragraphe vide où est le curseur', () => {
    const state = run(start(p('x'), p()), insertContents('headings'))
    expect(typesOf(state)).toEqual(['paragraph', 'heading', 'contents', 'paragraph'])
  })

  it('ne s\'insère pas deux fois, et les listes la suivent', () => {
    const state = run(start(p('x')), insertContents('headings'), insertContents('figures'), insertContents('headings'))
    expect(typesOf(state)).toEqual(['heading', 'contents', 'heading', 'contents', 'page_break', 'paragraph'])
    expect(activeContents(state)?.kind).toBe('headings')
    // Le titre d'une liste, lui, figure dans la table des matières.
    expect(titlesOf(state)).toEqual(['Table des figures'])
  })

  it('ne liste que les figures numérotées', () => {
    const { doc } = start(h(1, 'A'), figure('Un'), figure('Sans numéro', false), figure('Deux'), p())
    expect(listEntries(doc, 'figures', 3).map(({ number, title }) => `${number} ${title.textContent}`)).toEqual(['1.1 Un', '1.2 Deux'])
  })
})
