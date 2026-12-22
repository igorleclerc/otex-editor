import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, Selection, TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'
import { insertBlocks } from './commands'
import { schema, type EquationAlign } from './schema'

const { nodes } = schema

const isEquation = (node?: Node | null) => node?.type === nodes.equation || node?.type === nodes.inline_equation

/** L'équation sélectionnée. */
export function activeEquation({ selection }: EditorState): { node: Node; pos: number } | null {
  return selection instanceof NodeSelection && isEquation(selection.node) ? { node: selection.node, pos: selection.from } : null
}

/** Change le numéro ou l'alignement de l'équation sélectionnée. */
export function setEquation(attrs: { align?: EquationAlign; numbered?: boolean }): Command {
  return (state, dispatch) => {
    const equation = activeEquation(state)
    if (equation?.node.type !== nodes.equation) return false
    const tr = state.tr
    for (const [name, value] of Object.entries(attrs)) tr.setNodeAttribute(equation.pos, name, value)
    dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, equation.pos)))
    return true
  }
}

export interface EquationDraft {
  latex: string
  /** Sur sa propre ligne, et non dans une phrase. */
  display: boolean
  numbered: boolean
}

/** Insère une équation au curseur ou, sauf si `isNew`, remplace celle qui est sélectionnée. */
export function placeEquation({ latex, display, numbered }: EquationDraft, isNew: boolean): Command {
  return (state, dispatch) => {
    const { tr } = state
    const current = isNew ? null : activeEquation(state)
    const { $from, $to } = state.selection
    const inline = nodes.inline_equation.create({ latex })
    const block = nodes.equation.create({ latex, numbered })

    if (current && display === (current.node.type === nodes.equation)) {
      tr.setNodeMarkup(current.pos, null, { ...current.node.attrs, latex, ...(display && { numbered }) }, current.node.marks)
      tr.setSelection(NodeSelection.create(tr.doc, current.pos))
    } else if (current && !display) {
      tr.replaceWith(current.pos, current.pos + 1, nodes.paragraph.create(null, inline))
      tr.setSelection(NodeSelection.create(tr.doc, current.pos + 1))
    } else if (display) {
      if (current) tr.delete(current.pos, current.pos + 1)
      selectAfter(tr, insertBlocks(tr, tr.selection.$to, [block]) + 1)
    } else if ($to.parent.inlineContent && $from.sameParent($to)) {
      if (state.selection instanceof TextSelection) tr.replaceSelectionWith(inline)
      else tr.insert($to.pos, inline)
    } else {
      const start = insertBlocks(tr, tr.selection.$to, [nodes.paragraph.create(null, inline)])
      tr.setSelection(TextSelection.create(tr.doc, start + 2))
    }
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

const selectAfter = (tr: Transaction, pos: number) => tr.setSelection(Selection.near(tr.doc.resolve(pos)))

/** Double clic ou Entrée sur une équation : `open` l'ouvre dans son éditeur. */
export const equations = (open: () => void) =>
  new Plugin({
    props: {
      handleDoubleClickOn: (view, _pos, node, nodePos, _event, direct) => {
        if (!direct || !isEquation(node)) return false
        view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, nodePos)))
        open()
        return true
      },
      handleKeyDown: (view, event) => {
        if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || !activeEquation(view.state)) return false
        open()
        return true
      },
    },
  })
