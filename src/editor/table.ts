import { Fragment, Slice, type Node } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import {
  addColumnAfter,
  addColumnBefore,
  addRowAfter,
  addRowBefore,
  deleteColumn,
  deleteRow,
  goToNextCell,
  isInTable,
  selectedRect,
  tableEditing,
} from 'prosemirror-tables'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { insertBlocks } from './commands'
import { schema, type SideAlign, type TableBorders } from './schema'
import { columnShares } from './table-layout'

const { nodes } = schema

/** Du bloc au texte de sa première cellule, quand la légende est vide. */
const toFirstCell = (figure: Node, pos: number) => pos + 1 + figure.firstChild!.nodeSize + 3

/** Le tableau sélectionné, celui où l'on écrit ou celui dont on écrit la légende. */
export function activeTable({ selection }: EditorState): { node: Node; pos: number } | null {
  if (selection instanceof NodeSelection && selection.node.type === nodes.table_figure) {
    return { node: selection.node, pos: selection.from }
  }
  const { $from } = selection
  const node = $from.depth > 0 ? $from.node(1) : null
  return node?.type === nodes.table_figure ? { node, pos: $from.before(1) } : null
}

/** Alignement de la première cellule sélectionnée, ou `null` hors d'une cellule. */
export const activeCellAlign = (state: EditorState): SideAlign | null =>
  isInTable(state) ? state.selection.$from.parent.attrs.align : null

/** Insère un tableau vide et place le curseur dans sa première cellule. */
export function insertTable(rows: number, columns: number): Command {
  return (state, dispatch) => {
    const row = () => nodes.table_row.create(null, Array.from({ length: columns }, () => nodes.table_cell.create()))
    const table = nodes.table.create(null, Array.from({ length: rows }, row))
    const figure = nodes.table_figure.create(null, [nodes.caption.create(), table])
    const { tr } = state
    const start = insertBlocks(tr, state.selection.$to, [figure])
    tr.setSelection(TextSelection.create(tr.doc, toFirstCell(figure, start)))
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

/** Change les réglages du tableau actif. */
export function setTable(
  attrs: Partial<{ width: number; numbered: boolean; header: boolean; borders: TableBorders }>,
): Command {
  return (state, dispatch) => {
    const table = activeTable(state)
    if (!table) return false
    const { tr } = state
    for (const [name, value] of Object.entries(attrs)) tr.setNodeAttribute(table.pos, name, value)
    if (state.selection instanceof NodeSelection) tr.setSelection(NodeSelection.create(tr.doc, table.pos))
    dispatch?.(tr)
    return true
  }
}

export const deleteTable: Command = (state, dispatch) => {
  const table = activeTable(state)
  if (!table) return false
  const { tr } = state
  tr.delete(table.pos, table.pos + table.node.nodeSize)
  const $pos = tr.doc.resolve(Math.min(table.pos, tr.doc.content.size))
  dispatch?.(tr.setSelection(TextSelection.near($pos)).scrollIntoView())
  return true
}

/** Retire les lignes sélectionnées ; s'il n'en reste aucune, tout le tableau part. */
export const removeRows: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { top, bottom, map } = selectedRect(state)
  return (bottom - top === map.height ? deleteTable : deleteRow)(state, dispatch)
}

export const removeColumns: Command = (state, dispatch) => {
  if (!isInTable(state)) return false
  const { left, right, map } = selectedRect(state)
  return (right - left === map.width ? deleteTable : deleteColumn)(state, dispatch)
}

export { addColumnAfter, addColumnBefore, addRowAfter, addRowBefore }

/** Tab : la cellule suivante, ou une nouvelle ligne après la dernière. */
export const nextCell: Command = (state, dispatch, view) => {
  if (!isInTable(state)) return false
  if (goToNextCell(1)(state, dispatch)) return true
  addRowAfter(state, dispatch)
  if (view) goToNextCell(1)(view.state, dispatch)
  return true
}

export const previousCell: Command = (state, dispatch) => isInTable(state) && (goToNextCell(-1)(state, dispatch), true)

/** Entrée dans la légende d'un tableau : on passe à sa première cellule. */
export const enterTable: Command = (state, dispatch) => {
  const table = activeTable(state)
  if (!table || state.selection.$to.parent.type !== nodes.caption) return false
  const { tr } = state
  dispatch?.(tr.setSelection(TextSelection.create(tr.doc, toFirstCell(table.node, table.pos))).scrollIntoView())
  return true
}

/** Entrée dans une cellule : une nouvelle ligne de texte dans la même cellule. */
export const breakCellLine: Command = (state, dispatch) => {
  if (state.selection.$from.parent.type !== nodes.table_cell || !(state.selection instanceof TextSelection)) return false
  dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView())
  return true
}

/** Distance, en pixels, à laquelle un bord de colonne s'attrape. */
const GRIP = 5
/** Part minimale d'une colonne qu'on règle à la souris. */
const MIN_SHARE = 0.05

interface Resize {
  /** Position du nœud `table`. */
  table: number
  /** Colonne à gauche du bord. */
  column: number
  /** Parts pendant le glissement ; `null` quand la souris survole seulement le bord. */
  shares: number[] | null
}

/** Le bord entre deux colonnes sous la souris. Le bord droit du tableau n'en est pas un. */
function borderAt(view: EditorView, event: MouseEvent): Resize | null {
  const cell = event.target instanceof Element ? event.target.closest('td') : null
  const row = cell?.parentElement
  if (!cell || !row || !view.dom.contains(cell) || row.classList.contains('page-spacer')) return null
  const { left, right } = cell.getBoundingClientRect()
  const index = [...row.children].indexOf(cell)
  const column = event.clientX >= right - GRIP ? index : event.clientX <= left + GRIP ? index - 1 : -1
  if (column < 0 || column >= row.children.length - 1) return null
  const $cell = view.state.doc.resolve(view.posAtDOM(cell, 0))
  return { table: $cell.before(-2), column, shares: null }
}

function setShares(table: number, shares: number[]): Command {
  return (state, dispatch) => {
    const { tr } = state
    state.doc.nodeAt(table)?.forEach((row, offset) =>
      row.forEach((_, cellOffset, column) =>
        tr.setNodeAttribute(table + 2 + offset + cellOffset, 'colwidth', [Math.round(shares[column] * 1000)]),
      ),
    )
    dispatch?.(tr)
    return true
  }
}

const key = new PluginKey<Resize | null>('table-columns')

/** Donne leur largeur aux colonnes et permet de la changer en tirant leur bord. */
const columns = () => {
  const show = (view: EditorView, next: Resize | null) => {
    const current = key.getState(view.state)
    if (!current && !next) return
    if (current?.table === next?.table && current?.column === next?.column && current?.shares === next?.shares) return
    view.dispatch(view.state.tr.setMeta(key, { next }))
  }

  const drag = (view: EditorView, border: Resize, startX: number) => {
    const node = view.state.doc.nodeAt(border.table)!
    const before = columnShares(node)
    const dom = view.nodeDOM(border.table) as HTMLElement
    const { width } = dom.getBoundingClientRect()
    const pair = before[border.column] + before[border.column + 1]
    const least = Math.min(MIN_SHARE, pair / 2)
    let shares: number[] | null = null
    const move = (event: MouseEvent) => {
      const wanted = before[border.column] + (event.clientX - startX) / width
      const left = Math.min(pair - least, Math.max(least, wanted))
      shares = before.with(border.column, left).with(border.column + 1, pair - left)
      show(view, { ...border, shares })
    }
    const stop = () => {
      window.removeEventListener('mousemove', move)
      window.removeEventListener('mouseup', stop)
      const isUnchanged = view.state.doc.nodeAt(border.table) === node
      show(view, null)
      if (shares && isUnchanged) setShares(border.table, shares)(view.state, view.dispatch)
    }
    window.addEventListener('mousemove', move)
    window.addEventListener('mouseup', stop)
  }

  return new Plugin<Resize | null>({
    key,
    state: {
      init: () => null,
      apply: (tr, value) => {
        const change: { next: Resize | null } | undefined = tr.getMeta(key)
        return change ? change.next : tr.docChanged ? null : value
      },
    },
    props: {
      attributes: (state): Record<string, string> => (key.getState(state) ? { class: 'on-column-border' } : {}),
      decorations: (state) => {
        const resize = key.getState(state)
        const decorations: Decoration[] = []
        state.doc.descendants((node, pos) => {
          if (node.type !== nodes.table) return node.type === nodes.table_figure
          const shares = resize?.table === pos && resize.shares ? resize.shares : columnShares(node)
          node.firstChild!.forEach((cell, offset, column) => {
            const start = pos + 2 + offset
            const width = `width: ${(shares[column] * 100).toFixed(3)}%`
            decorations.push(Decoration.node(start, start + cell.nodeSize, { style: width }))
          })
          return false
        })
        return DecorationSet.create(state.doc, decorations)
      },
      handleDOMEvents: {
        mousemove: (view, event) => {
          if (!event.buttons) show(view, borderAt(view, event))
          return false
        },
        mouseleave: (view, event) => {
          if (!event.buttons) show(view, null)
          return false
        },
        mousedown: (view, event) => {
          const border = event.button === 0 ? borderAt(view, event) : null
          if (!border) return false
          event.preventDefault()
          drag(view, border, event.clientX)
          return true
        },
      },
    },
  })
}

/** Adapte ce qu'on colle : des cellules, un tableau entier ou un bout de texte venu d'une cellule. */
export function adaptPastedTable(slice: Slice, inTable: boolean): Slice {
  const first = slice.content.firstChild
  if (!first) return slice
  const isAlone = slice.content.childCount === 1
  if (first.type === nodes.table_cell && isAlone) return new Slice(first.content, 0, 0)
  // Dans un tableau, un autre tableau remplit les cellules au lieu de s'insérer après.
  if (first.type === nodes.table_figure && isAlone && inTable) return new Slice(Fragment.from(first.lastChild!), 0, 0)
  // Hors d'un tableau, des cellules forment un nouveau tableau.
  if ((first.type === nodes.table_row || first.type === nodes.table) && !inTable) {
    const cells = first.type === nodes.table ? first : nodes.table.create(null, slice.content)
    const table = nodes.table_figure.create(null, [nodes.caption.create(), cells])
    return new Slice(Fragment.from(table), 0, 0)
  }
  return slice
}

const pasting = new Plugin({
  props: { transformPasted: (slice, view) => adaptPastedTable(slice, isInTable(view.state)) },
})

export const tables = () => [columns(), pasting, tableEditing()]
