import { NodeRange, type Node, type NodeType } from 'prosemirror-model'
import { wrapRangeInList } from 'prosemirror-schema-list'
import { TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'
import { findWrapping, liftTarget } from 'prosemirror-transform'
import { schema, type Align, type MarkName } from './schema'

const { nodes, marks } = schema

export type BlockStyle = 'normal' | 'heading1' | 'heading2' | 'heading3' | 'quote'
export type ListKind = 'bullet_list' | 'ordered_list'

const HEADING_LEVELS = { heading1: 1, heading2: 2, heading3: 3 } as const

/** Profondeur du plus proche ancêtre d'un de ces types, ou -1. */
function ancestorDepth(state: EditorState, ...types: NodeType[]): number {
  const { $from } = state.selection
  for (let depth = $from.depth; depth > 0; depth--) {
    if (types.includes($from.node(depth).type)) return depth
  }
  return -1
}

export function activeStyle(state: EditorState): BlockStyle {
  if (ancestorDepth(state, nodes.blockquote) > 0) return 'quote'
  const { parent } = state.selection.$from
  return parent.type === nodes.heading ? (`heading${parent.attrs.level}` as BlockStyle) : 'normal'
}

export function activeList(state: EditorState): ListKind | null {
  const depth = ancestorDepth(state, nodes.bullet_list, nodes.ordered_list)
  return depth > 0 ? (state.selection.$from.node(depth).type.name as ListKind) : null
}

export function activeAlign(state: EditorState): Align | null {
  const { parent } = state.selection.$from
  return parent.type === nodes.paragraph ? parent.attrs.align : null
}

export function isMarkActive(state: EditorState, name: MarkName): boolean {
  const { empty, $from, from, to } = state.selection
  if (empty) return !!marks[name].isInSet(state.storedMarks ?? $from.marks())
  return state.doc.rangeHasMark(from, to, marks[name])
}

/** Appelle `visit` pour chaque titre ou paragraphe touché par la sélection. */
function eachTextblock(tr: Transaction, visit: (node: Node, pos: number) => void) {
  tr.doc.nodesBetween(tr.selection.from, tr.selection.to, (node, pos) => {
    if (node.isTextblock) visit(node, pos)
  })
}

/** Sort la sélection des blocs de ces types. Renvoie `false` si c'est impossible. */
function liftOutOf(tr: Transaction, ...containers: NodeType[]): boolean {
  for (;;) {
    let inside: number | null = null
    eachTextblock(tr, (_, pos) => {
      const $pos = tr.doc.resolve(pos)
      for (let depth = $pos.depth; depth > 0 && inside === null; depth--) {
        if (containers.includes($pos.node(depth).type)) inside = pos + 1
      }
    })
    if (inside === null) return true

    const $pos = tr.doc.resolve(inside)
    const depth = $pos.depth - 1
    // D'abord le bloc seul ; sinon tout son conteneur, par exemple avec sa sous-liste.
    const alone = $pos.blockRange()!
    const whole = new NodeRange(tr.doc.resolve($pos.start(depth)), tr.doc.resolve($pos.end(depth)), depth)
    const range = liftTarget(alone) === null ? whole : alone
    const target = liftTarget(range)
    if (target === null) return false
    tr.lift(range, target)
  }
}

function headingsToParagraphs(tr: Transaction) {
  eachTextblock(tr, (node, pos) => {
    if (node.type === nodes.heading) tr.setNodeMarkup(pos, nodes.paragraph)
  })
}

/** Applique un style aux blocs sélectionnés, en les sortant d'une citation ou d'une liste s'il le faut. */
export function setStyle(style: BlockStyle): Command {
  return (state, dispatch) => {
    if (style === 'quote' && activeStyle(state) === 'quote') return true
    const tr = state.tr
    // « Normal » garde les listes : leur texte est déjà en style Normal.
    if (!liftOutOf(tr, nodes.blockquote, ...(style === 'normal' ? [] : [nodes.list_item]))) return false

    if (style === 'normal' || style === 'quote') {
      headingsToParagraphs(tr)
    } else {
      const level = HEADING_LEVELS[style]
      tr.setBlockType(tr.selection.from, tr.selection.to, nodes.heading, (old) => ({
        level,
        numbered: old.attrs.numbered ?? true,
      }))
    }
    if (style === 'quote') {
      const range = tr.selection.$from.blockRange(tr.selection.$to)
      const wrapping = range && findWrapping(range, nodes.blockquote)
      if (!wrapping) return false
      tr.wrap(range, wrapping)
    }
    if (tr.docChanged) dispatch?.(tr.scrollIntoView())
    return true
  }
}

export const toggleQuote: Command = (state, dispatch) =>
  setStyle(activeStyle(state) === 'quote' ? 'normal' : 'quote')(state, dispatch)

/** Crée la liste, la retire, ou passe de puces à numéros. */
export function toggleList(kind: ListKind): Command {
  return (state, dispatch) => {
    const tr = state.tr
    const depth = ancestorDepth(state, nodes.bullet_list, nodes.ordered_list)
    const { $from } = state.selection
    if (depth > 0 && $from.node(depth).type !== nodes[kind]) {
      tr.setNodeMarkup($from.before(depth), nodes[kind])
    } else {
      if (!liftOutOf(tr, nodes.blockquote, nodes.list_item)) return false
      if (depth < 0) {
        headingsToParagraphs(tr)
        const range = tr.selection.$from.blockRange(tr.selection.$to)
        if (!range || !wrapRangeInList(tr, range, nodes[kind])) return false
      }
    }
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

export function setAlign(align: Align): Command {
  return (state, dispatch) => {
    const { from, to } = state.selection
    const tr = state.tr
    let found = false
    state.doc.nodesBetween(from, to, (node, pos) => {
      if (node.type !== nodes.paragraph) return
      found = true
      tr.setNodeAttribute(pos, 'align', align)
    })
    if (found) dispatch?.(tr)
    return found
  }
}

export function setHeadingNumbered(numbered: boolean): Command {
  return (state, dispatch) => {
    const { $from } = state.selection
    if ($from.parent.type !== nodes.heading) return false
    dispatch?.(state.tr.setNodeAttribute($from.before(), 'numbered', numbered))
    return true
  }
}

/** Ajoute un Titre 1 vide à la fin du document et y place le curseur. */
export const appendSection: Command = (state, dispatch) => {
  const end = state.doc.content.size
  const tr = state.tr.insert(end, nodes.heading.create({ level: 1 }))
  tr.setSelection(TextSelection.create(tr.doc, end + 1))
  dispatch?.(tr.scrollIntoView())
  return true
}
