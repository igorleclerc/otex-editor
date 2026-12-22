import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { insertPageBreak, setStyle, toggleList } from './commands'
import { activeFigure, insertFigures, leaveCaption, setFigure, stopAtCaptionStart } from './figure'
import { joinPreviousFigure, leaveRow, placeBeside, figureRows } from './figure-row'
import { jpegOrientation, naturalWidth } from './image'
import { sheetOf } from './sheet'
import { getNumbers } from './outline'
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
  it('sort de la légende avec Entrée et ne touche pas à la figure avec Retour arrière', () => {
    const root = doc(figure('un'), p('b'))
    const left = run(at(root, 4), leaveCaption)
    expect(shape(left.doc)).toEqual(['figure:un', 'paragraph:', 'paragraph:b'])
    expect(left.selection.$from.index(0)).toBe(1)
    expect(stopAtCaptionStart(at(root, 2))).toBe(true)
    expect(stopAtCaptionStart(at(root, 3))).toBe(false)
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

describe('images côte à côte', () => {
  const row = (...captions: string[]) => schema.node('figure_row', null, captions.map((caption) => figure(caption)))
  /** Le document sur une ligne : « [a b] c » pour une rangée de deux figures puis une figure. */
  const layout = (root: Node) =>
    root.children
      .map((node) => (node.type.name === 'figure_row' ? `[${node.children.map((n) => n.textContent).join(' ')}]` : node.textContent))
      .join(' ')
  const find = (root: Node, caption: string) => {
    let found = -1
    root.descendants((node, pos) => {
      if (node.type.name === 'figure' && node.textContent === caption) found = pos
    })
    return found
  }
  const start = (root: Node, caption: string) =>
    EditorState.create({ doc: root, plugins: [figureRows()], selection: NodeSelection.create(root, find(root, caption)) })
  const move = (root: Node, caption: string, side: 'left' | 'right', target: string) => {
    const source = find(root, caption)
    const state = run(start(root, caption), placeBeside(find(root, target), side, [root.nodeAt(source)!], source))
    expect(activeFigure(state)?.node.textContent).toBe(caption)
    return layout(state.doc)
  }

  it("place une figure à gauche ou à droite d'une autre", () => {
    const root = doc(figure('a'), p('texte'), figure('b'), p())
    expect(move(root, 'a', 'right', 'b')).toBe('texte [b a] ')
    expect(move(root, 'a', 'left', 'b')).toBe('texte [a b] ')
    expect(move(root, 'b', 'right', 'a')).toBe('[a b] texte ')
    expect(move(root, 'b', 'left', 'a')).toBe('[b a] texte ')
  })

  it("change l'ordre d'une rangée, même pleine", () => {
    const root = doc(row('a', 'b', 'c', 'd'), figure('e'), p())
    expect(move(root, 'a', 'right', 'c')).toBe('[b c a d] e ')
    expect(move(root, 'd', 'left', 'a')).toBe('[d a b c] e ')
    expect(move(root, 'b', 'right', 'a')).toBe('[a b c d] e ')
    expect(placeBeside(find(root, 'a'), 'left', [root.nodeAt(find(root, 'e'))!], find(root, 'e'))(start(root, 'e'))).toBe(false)
  })

  it("défait une rangée qui n'a plus qu'une image", () => {
    const root = doc(row('a', 'b'), figure('c'), p())
    expect(move(root, 'a', 'left', 'c')).toBe('b [a c] ')
    expect(layout(run(start(root, 'a'), (state, dispatch) => (dispatch?.(state.tr.deleteSelection()), true)).doc)).toBe('b c ')
  })

  it('rejoint la rangée précédente et en ressort', () => {
    const joined = run(start(doc(row('a', 'b'), figure('c'), p()), 'c'), joinPreviousFigure)
    expect(layout(joined.doc)).toBe('[a b c] ')
    const left = run(joined, leaveRow)
    expect(layout(left.doc)).toBe('[a b] c ')
    expect(activeFigure(left)?.node.textContent).toBe('c')
    expect(joinPreviousFigure(start(doc(p('texte'), figure('a')), 'a'))).toBe(false)
  })

  it('place le texte et les insertions après la rangée', () => {
    const root = doc(row('a', 'b'), p('fin'))
    const inCaption = at(root, find(root, 'a') + 2)
    expect(shape(run(inCaption, leaveCaption).doc)).toEqual(['figure_row:ab', 'paragraph:', 'paragraph:fin'])
    expect(shape(run(inCaption, insertFigures([image])).doc)).toEqual(['figure_row:ab', 'figure:', 'paragraph:fin'])
    for (const state of [inCaption, start(root, 'a')]) {
      expect(shape(run(state, insertPageBreak).doc).slice(0, 2)).toEqual(['figure_row:ab', 'page_break:'])
    }
  })

  it('numérote de gauche à droite', () => {
    expect([...getNumbers(doc(figure('a'), row('b', 'c'), figure('d')), 'figure').values()]).toEqual(['1', '2', '3', '4'])
  })
})

describe('numéros et dimensions', () => {
  it('numérote comme LaTeX', () => {
    const root = doc(figure(), h(), figure(), figure('', { numbered: false }), figure(), h(false), figure(), h(), figure())
    expect([...getNumbers(root, 'figure').values()]).toEqual(['1', '1.1', '1.2', '1.3', '2.1'])
  })

  it('part de la taille naturelle sans déborder', () => {
    expect(naturalWidth({ ...image, pixelWidth: 283 }, sheetOf({}))).toBe(50)
    expect(naturalWidth({ ...image, pixelWidth: 5000 }, sheetOf({}))).toBe(100)
    expect(naturalWidth({ ...image, pixelWidth: 5 }, sheetOf({}))).toBe(10)
  })

  it("lit l'orientation d'une photo", () => {
    const exif = [0xff, 0xd8, 0xff, 0xe1, 0, 34, 0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 0, 0, 0, 8, 0, 1]
    const entry = [0x01, 0x12, 0, 3, 0, 0, 0, 1, 0, 6, 0, 0, 0, 0, 0, 0]
    expect(jpegOrientation(new Uint8Array([...exif, ...entry]))).toBe(6)
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda]))).toBe(1)
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff]))).toBe(1)
  })
})
