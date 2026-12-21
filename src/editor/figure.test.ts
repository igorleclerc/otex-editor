import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { insertPageBreak, setStyle, toggleList } from './commands'
import { activeFigure, insertFigures, leaveCaption, selectFigureFromCaption, setFigure } from './figure'
import { jpegOrientation, naturalWidth } from './image'
import { getFigureNumbers } from './outline'
import { schema } from './schema'

const image = { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 200, pixelHeight: 100 }
const p = (text = '') => schema.node('paragraph', null, text ? schema.text(text) : [])
const h = (numbered = true) => schema.node('heading', { level: 1, numbered }, schema.text('Titre'))
const figure = (caption = '', attrs = {}) =>
  schema.node('figure', { ...image, ...attrs }, schema.node('caption', null, caption ? schema.text(caption) : []))
const doc = (...content: Node[]) => schema.node('doc', null, content)

const at = (root: Node, pos: number) =>
  EditorState.create({ doc: root, selection: TextSelection.create(root, pos) })
const selected = (root: Node, pos: number) =>
  EditorState.create({ doc: root, selection: NodeSelection.create(root, pos) })

function run(state: EditorState, command: Command) {
  let next = state
  expect(command(state, (tr) => (next = state.apply(tr)))).toBe(true)
  next.doc.check()
  return next
}
const shape = (root: Node) => root.children.map((node) => `${node.type.name}:${node.textContent}`)

describe('insertion', () => {
  it('ne coupe pas la phrase et place le curseur dans la légende', () => {
    const state = run(at(doc(p('avant'), p('après')), 3), insertFigures([image]))
    expect(shape(state.doc)).toEqual(['paragraph:avant', 'figure:', 'paragraph:après'])
    expect(state.selection.$from.parent.type.name).toBe('caption')
  })

  it("remplace un paragraphe vide et laisse de quoi écrire à la fin", () => {
    const state = run(at(doc(p()), 1), insertFigures([image, image]))
    expect(shape(state.doc)).toEqual(['figure:', 'figure:', 'paragraph:'])
  })

  it('se place après la liste ou la figure où est le curseur', () => {
    const list = schema.node('bullet_list', null, schema.node('list_item', null, p('a')))
    expect(shape(run(at(doc(list, p('b')), 3), insertFigures([image])).doc)[1]).toBe('figure:')
    expect(shape(run(at(doc(figure('un'), p('b')), 3), insertFigures([image])).doc)).toEqual([
      'figure:un',
      'figure:',
      'paragraph:b',
    ])
  })
})

describe('édition', () => {
  it('sort de la légende avec Entrée et sélectionne la figure avec Retour arrière', () => {
    const root = doc(figure('un'), p('b'))
    const left = run(at(root, 4), leaveCaption)
    expect(shape(left.doc)).toEqual(['figure:un', 'paragraph:', 'paragraph:b'])
    expect(left.selection.$from.index(0)).toBe(1)
    expect(activeFigure(run(at(root, 2), selectFigureFromCaption))?.pos).toBe(0)
  })

  it("règle la figure sélectionnée sans perdre la sélection", () => {
    const state = run(selected(doc(figure('un'), p()), 0), setFigure({ width: 40, numbered: false }))
    expect(activeFigure(state)?.node.attrs).toMatchObject({ width: 40, numbered: false, src: image.src })
  })

  it("garde l'image quand on applique un style, une liste ou un saut de page", () => {
    const root = doc(figure('un'), p())
    for (const command of [setStyle('heading1'), setStyle('quote'), toggleList('bullet_list'), insertPageBreak]) {
      for (const state of [at(root, 2), selected(root, 0)]) {
        let next = state
        command(state, (tr) => (next = state.apply(tr)))
        next.doc.check()
        expect(shape(next.doc)[0]).toBe('figure:un')
      }
    }
  })
})

describe('numéros et dimensions', () => {
  it('numérote comme LaTeX', () => {
    const root = doc(figure(), h(), figure(), figure('', { numbered: false }), figure(), h(false), figure(), h(), figure())
    expect([...getFigureNumbers(root).values()]).toEqual(['1', '1.1', '1.2', '1.3', '2.1'])
  })

  it('part de la taille naturelle sans déborder', () => {
    expect(naturalWidth({ ...image, pixelWidth: 283 })).toBe(50)
    expect(naturalWidth({ ...image, pixelWidth: 5000 })).toBe(100)
    expect(naturalWidth({ ...image, pixelWidth: 5 })).toBe(10)
  })

  it("lit l'orientation d'une photo", () => {
    const exif = [0xff, 0xd8, 0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1]
    const entry = [0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]
    expect(jpegOrientation(new Uint8Array([...exif, ...entry]))).toBe(6)
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda]))).toBe(1)
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(1)
  })
})
