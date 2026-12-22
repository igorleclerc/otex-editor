import { Fragment, Slice, type Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { CellSelection } from 'prosemirror-tables'
import { describe, expect, it } from 'vitest'
import { insertPageBreak, setAlign, setFont, setStyle, toggleList } from './commands'
import { activeFigure, stopAtCaptionStart } from './figure'
import { parseDocument, serializeDocument } from './file'
import { getFigureNumbers } from './outline'
import { schema } from './schema'
import { columnShares } from './table-layout'
import {
  activeCellAlign,
  activeTable,
  addColumnAfter,
  addRowAfter,
  adaptPastedTable,
  breakCellLine,
  enterTable,
  insertTable,
  nextCell,
  removeColumns,
  removeRows,
  setTable,
} from './table'

const p = (text = '') => schema.node('paragraph', null, text ? schema.text(text) : [])
const cell = (text: string, attrs = {}) => schema.node('table_cell', attrs, text ? schema.text(text) : [])
/** `table('a b', 'c d')` : deux lignes de deux cellules. */
const table = (...rows: string[]) =>
  schema.node('table_figure', null, [
    schema.node('caption'),
    schema.node('table', null, rows.map((row) => schema.node('table_row', null, row.split(' ').map((text) => cell(text))))),
  ])
const doc = (...content: Node[]) => schema.node('doc', null, content)

function find(root: Node, text: string) {
  let found = -1
  root.descendants((node, pos) => {
    if (node.isTextblock && node.textContent === text) found = pos
  })
  return found
}
const at = (root: Node, text: string) =>
  EditorState.create({ doc: root, selection: TextSelection.create(root, find(root, text) + 1) })
const cells = (root: Node, from: string, to: string) =>
  EditorState.create({ doc: root, selection: CellSelection.create(root, find(root, from), find(root, to)) })

function run(state: EditorState, command: Command) {
  let next = state
  expect(command(state, (tr) => (next = state.apply(tr)))).toBe(true)
  next.doc.check()
  return next
}
/** « a b / c d » pour un tableau, le texte pour les autres blocs. */
const shape = (root: Node) =>
  root.children.map((node) =>
    node.type.name === 'table_figure'
      ? node.lastChild!.children.map((row) => row.children.map((c) => c.textContent || '_').join(' ')).join(' / ')
      : node.textContent,
  )

describe('tableau', () => {
  it("s'insère après le paragraphe, curseur dans la première cellule", () => {
    const root = doc(p('avant'), p('après'))
    const start = EditorState.create({ doc: root, selection: TextSelection.create(root, 4) })
    const state = run(start, insertTable(2, 3))
    expect(shape(state.doc)).toEqual(['avant', '_ _ _ / _ _ _', 'après'])
    expect(state.selection.$from.parent.type.name).toBe('table_cell')
    expect(state.selection.$from.index(2)).toBe(0)
    expect(activeCellAlign(state)).toBe('left')
  })

  it('laisse de quoi écrire à la fin du document', () => {
    expect(shape(run(at(doc(p()), ''), insertTable(1, 1)).doc)).toEqual(['_', ''])
  })

  it('ajoute et retire des lignes et des colonnes', () => {
    const root = doc(table('a b', 'c d'), p('fin'))
    expect(shape(run(at(root, 'a'), addRowAfter).doc)[0]).toBe('a b / _ _ / c d')
    expect(shape(run(at(root, 'a'), addColumnAfter).doc)[0]).toBe('a _ b / c _ d')
    expect(shape(run(at(root, 'a'), removeRows).doc)[0]).toBe('c d')
    expect(shape(run(at(root, 'd'), removeColumns).doc)[0]).toBe('a / c')
    expect(shape(run(cells(root, 'a', 'c'), removeRows).doc)).toEqual(['fin'])
  })

  it("passe d'une cellule à l'autre avec Tab et de la légende au tableau avec Entrée", () => {
    const root = doc(table('a b', 'c d'), p())
    expect(run(at(root, 'b'), nextCell).selection.$from.parent.textContent).toBe('c')
    const caption = EditorState.create({ doc: root, selection: TextSelection.create(root, 2) })
    expect(run(caption, enterTable).selection.$from.parent.textContent).toBe('a')
    expect(activeFigure(caption)).toBeNull()
    expect(activeTable(caption)?.pos).toBe(0)
    expect(stopAtCaptionStart(caption)).toBe(true)
    expect(run(at(root, 'a'), breakCellLine).doc.firstChild!.lastChild!.firstChild!.firstChild!.childCount).toBe(2)
  })

  it('ne met en forme que les cellules sélectionnées', () => {
    const root = doc(table('a b', 'c d'), p())
    const aligned = run(cells(root, 'a', 'c'), setAlign('right')).doc
    const fonts = run(cells(root, 'a', 'c'), setFont('tex-gyre-heros')).doc
    for (const text of ['a', 'b', 'c', 'd']) {
      const isInColumn = text === 'a' || text === 'c'
      expect(aligned.nodeAt(find(aligned, text))!.attrs.align).toBe(isInColumn ? 'right' : 'left')
      expect(fonts.nodeAt(find(fonts, text))!.firstChild!.marks).toHaveLength(isInColumn ? 1 : 0)
    }
    expect(setAlign('justify')(at(root, 'a'))).toBe(false)
  })

  it('reste entier quand on applique un style, une liste ou un saut de page', () => {
    const root = doc(table('a b', 'c d'), p())
    const selected = EditorState.create({ doc: root, selection: NodeSelection.create(root, 0) })
    for (const command of [setStyle('heading1'), setStyle('quote'), toggleList('bullet_list'), insertPageBreak]) {
      for (const state of [at(root, 'a'), cells(root, 'a', 'd'), selected]) {
        let next = state
        command(state, (tr) => (next = state.apply(tr)))
        next.doc.check()
        expect(shape(next.doc)[0]).toBe('a b / c d')
      }
    }
  })

  it('garde ses réglages dans le fichier', () => {
    const state = run(at(doc(table('a b'), p()), 'a'), setTable({ borders: 'grid', width: 60, header: false }))
    expect(parseDocument(serializeDocument(state.doc)).eq(state.doc)).toBe(true)
  })

  it('adapte ce qui est collé à la place du curseur', () => {
    const root = doc(table('a b', 'c d'), p())
    // Une sélection partielle : la sélection de tout le tableau copie le nœud `table`.
    const wide = doc(table('a b', 'c d', 'e f'), p())
    const selection = cells(wide, 'a', 'd').selection.content()
    expect(adaptPastedTable(selection, true)).toBe(selection)
    expect(shape(schema.node('doc', null, adaptPastedTable(selection, false).content))).toEqual(['a b / c d'])
    const text = new Slice(Fragment.from(cell('a')), 1, 1)
    expect(adaptPastedTable(text, true).content.toString()).toBe('<"a">')
    const whole = new Slice(Fragment.from(root.firstChild!), 0, 0)
    expect(adaptPastedTable(whole, true).content.firstChild!.type.name).toBe('table')
    expect(adaptPastedTable(whole, false)).toBe(whole)
  })

  it('a son propre compteur', () => {
    const root = doc(schema.node('heading', { level: 1 }), table('a'), table('b'))
    expect([...getFigureNumbers(root, 'table_figure').values()]).toEqual(['1.1', '1.2'])
    expect(getFigureNumbers(root).size).toBe(0)
  })

  it('donne la largeur moyenne aux colonnes sans réglage', () => {
    const row = [cell('a', { colwidth: [600] }), cell('b', { colwidth: [200] }), cell('c')]
    const shares = columnShares(schema.node('table', null, schema.node('table_row', null, row)))
    expect(shares.map((share) => Number(share.toFixed(3)))).toEqual([0.5, 0.167, 0.333])
  })
})
