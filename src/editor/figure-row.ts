import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey, type Command, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { activeFigure } from './figure'
import { MAX_COLUMNS, schema } from './schema'

const { nodes } = schema

export type Side = 'left' | 'right'

const rowOf = (state: EditorState, pos: number) => {
  const { parent } = state.doc.resolve(pos)
  return parent.type === nodes.figure_row ? parent : null
}

/** Nombre d'images sur la ligne de la figure placée à `pos`. */
export const columnsAt = (state: EditorState, pos: number) => rowOf(state, pos)?.childCount ?? 1

/**
 * Met des figures à côté de celle qui se trouve à `target`. `source` est la position de la
 * figure à déplacer : sans elle, les figures sont nouvelles.
 */
export function placeBeside(target: number, side: Side, figures: Node[], source?: number): Command {
  return (state, dispatch) => {
    const node = state.doc.nodeAt(target)
    if (node?.type !== nodes.figure || source === target) return false
    const row = rowOf(state, target)
    const staysInRow = row !== null && source !== undefined && rowOf(state, source) === row
    if ((row?.childCount ?? 1) + figures.length - (staysInRow ? 1 : 0) > MAX_COLUMNS) return false

    const { tr } = state
    let placed = side === 'left' ? target : target + node.nodeSize
    if (staysInRow) {
      // La rangée peut déjà être pleine : on retire la figure avant de la replacer.
      tr.delete(source, source + state.doc.nodeAt(source)!.nodeSize)
      placed = tr.mapping.map(placed)
      tr.insert(placed, figures)
    } else {
      if (row) tr.insert(placed, figures)
      else {
        const content = side === 'left' ? [...figures, node] : [node, ...figures]
        tr.replaceWith(target, target + node.nodeSize, nodes.figure_row.create(null, content))
        placed++
      }
      if (source !== undefined) {
        const from = tr.mapping.map(source)
        const steps = tr.steps.length
        tr.delete(from, from + state.doc.nodeAt(source)!.nodeSize)
        placed = tr.mapping.slice(steps).map(placed)
      }
    }
    dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, placed)).scrollIntoView())
    return true
  }
}

/** Met la figure active à droite de l'image ou de la rangée qui la précède. */
export const joinPreviousFigure: Command = (state, dispatch) => {
  const figure = activeFigure(state)
  if (!figure || rowOf(state, figure.pos)) return false
  const previous = state.doc.resolve(figure.pos).nodeBefore
  const last = previous?.type === nodes.figure_row ? previous.lastChild! : previous
  if (last?.type !== nodes.figure) return false
  const end = previous === last ? figure.pos : figure.pos - 1
  return placeBeside(end - last.nodeSize, 'right', [figure.node], figure.pos)(state, dispatch)
}

/** Sort la figure active de sa rangée et la place dessous. */
export const leaveRow: Command = (state, dispatch) => {
  const figure = activeFigure(state)
  if (!figure || !rowOf(state, figure.pos)) return false
  const { tr } = state
  const after = state.doc.resolve(figure.pos).after()
  tr.insert(after, figure.node).delete(figure.pos, figure.pos + figure.node.nodeSize)
  dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, after - figure.node.nodeSize)).scrollIntoView())
  return true
}

export interface SideDrop {
  target: number
  side: Side
}

/** Le côté d'une image visé par la souris, ou `null` si ce qu'on dépose va au-dessus ou au-dessous. */
export function sideAt(view: EditorView, event: DragEvent, count: number): SideDrop | null {
  if (!(event.target instanceof Element)) return null
  const element = event.target.closest('figure')
  if (!element || !view.dom.contains(element)) return null
  const target = view.state.doc.resolve(view.posAtDOM(element, 0)).before()
  const isInRow = rowOf(view.state, target) !== null
  const { left, right } = (isInRow ? element : element.querySelector('img')!).getBoundingClientRect()
  // Au milieu d'une image seule, on garde le dépôt au-dessus ou au-dessous.
  const edge = (right - left) * (isInRow ? 0.5 : 1 / 3)
  const side = event.clientX < left + edge ? 'left' : event.clientX >= right - edge ? 'right' : null
  if (!side) return null
  const source = draggedFigure(view)
  const figures = source ? [source.node] : Array<Node>(count).fill(view.state.doc.nodeAt(target)!)
  return placeBeside(target, side, figures, source?.pos)(view.state) ? { target, side } : null
}

/** La figure de cette page que l'on fait glisser. */
export function draggedFigure(view: EditorView): { node: Node; pos: number } | null {
  const { selection } = view.state
  const isFigure = selection instanceof NodeSelection && selection.node.type === nodes.figure
  return view.dragging && isFigure ? { node: selection.node, pos: selection.from } : null
}

const key = new PluginKey<SideDrop | null>('figure-rows')

/** Montre où l'image va se placer et défait les rangées qui n'ont plus qu'une image. */
export const figureRows = () => {
  const show = (view: EditorView, next: SideDrop | null) => {
    const current = key.getState(view.state)
    if (current?.target === next?.target && current?.side === next?.side) return
    view.dispatch(view.state.tr.setMeta(key, { next }))
  }
  return new Plugin<SideDrop | null>({
    key,
    state: {
      init: () => null,
      apply: (tr, value) => {
        const change: { next: SideDrop | null } | undefined = tr.getMeta(key)
        return change ? change.next : tr.docChanged ? null : value
      },
    },
    props: {
      attributes: (state): Record<string, string> => (key.getState(state) ? { class: 'side-drop' } : {}),
      decorations: (state) => {
        const drop = key.getState(state)
        if (!drop) return null
        const end = drop.target + state.doc.nodeAt(drop.target)!.nodeSize
        return DecorationSet.create(state.doc, [Decoration.node(drop.target, end, { class: `drop-${drop.side}` })])
      },
      handleDOMEvents: {
        dragover: (view, event) => {
          const files = event.dataTransfer?.types.includes('Files')
          show(view, files || draggedFigure(view) ? sideAt(view, event, event.dataTransfer?.items.length || 1) : null)
          return false
        },
        dragleave: (view, event) => {
          if (!(event.relatedTarget instanceof globalThis.Node && view.dom.contains(event.relatedTarget))) show(view, null)
          return false
        },
        dragend: (view) => {
          show(view, null)
          return false
        },
      },
      handleDrop: (view, event) => {
        const source = draggedFigure(view)
        const drop = source && sideAt(view, event, 1)
        show(view, null)
        if (!drop) return false
        placeBeside(drop.target, drop.side, [source.node], source.pos)(view.state, view.dispatch)
        view.focus()
        return true
      },
    },
    appendTransaction: (transactions, _, state) => {
      if (!transactions.some((tr) => tr.docChanged)) return null
      const { tr } = state
      state.doc.forEach((node, pos) => {
        if (node.type !== nodes.figure_row || node.childCount > 1) return
        const start = tr.mapping.map(pos)
        const end = start + node.nodeSize
        const range = tr.doc.resolve(start + 1).blockRange(tr.doc.resolve(end - 1))
        if (node.childCount && range) tr.lift(range, 0)
        else tr.delete(start, end)
      })
      return tr.docChanged ? tr : null
    },
  })
}
