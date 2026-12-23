import { NodeRange, type Attrs, type MarkType, type Node, type NodeType, type ResolvedPos } from 'prosemirror-model'
import { wrapRangeInList } from 'prosemirror-schema-list'
import { NodeSelection, Selection, TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'
import { CellSelection } from 'prosemirror-tables'
import { findWrapping, liftTarget } from 'prosemirror-transform'
import { schema, type Align, type MarkName, type SideAlign } from './schema'
import type { Bands } from './bands'
import type { SheetSettings } from './sheet'
import type { TitlePage } from './title-page'
import type { FontId } from './typography'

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

export function activeAlign(state: EditorState): Align | SideAlign | null {
  const { parent } = state.selection.$from
  return parent.type === nodes.paragraph || parent.type === nodes.table_cell ? parent.attrs.align : null
}

export function isMarkActive(state: EditorState, name: MarkName): boolean {
  const { empty, $from, ranges } = state.selection
  if (empty) return !!marks[name].isInSet(state.storedMarks ?? $from.marks())
  return ranges.some((range) => state.doc.rangeHasMark(range.$from.pos, range.$to.pos, marks[name]))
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
        id: old.attrs.id ?? null,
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

/** Aligne les paragraphes ou les cellules sélectionnés. Un paragraphe ne va pas à droite, une cellule ne se justifie pas. */
export function setAlign(align: Align | SideAlign): Command {
  return (state, dispatch) => {
    const tr = state.tr
    let found = false
    // Une sélection de cellules a une plage par cellule.
    for (const { $from, $to } of state.selection.ranges) {
      state.doc.nodesBetween($from.pos, $to.pos, (node, pos) => {
        const accepts =
          (node.type === nodes.paragraph && align !== 'right') || (node.type === nodes.table_cell && align !== 'justify')
        if (!accepts) return
        found = true
        tr.setNodeAttribute(pos, 'align', align)
      })
    }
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

/** Où insérer un bloc sans couper de phrase, de liste ou de citation : avant ou après le bloc courant. */
export function insertionPoint($pos: ResolvedPos): number {
  if ($pos.depth === 0) return $pos.pos
  const isBefore = $pos.depth === 1 && $pos.parentOffset === 0 && $pos.parent.childCount > 0
  return isBefore ? $pos.before(1) : $pos.after(1)
}

/** Insère des blocs à `$at` sans couper de phrase, et renvoie leur position. Un paragraphe vide leur cède sa place. */
export function insertBlocks(tr: Transaction, $at: ResolvedPos, blocks: Node[]): number {
  const isEmptyParagraph = $at.depth === 1 && $at.parent.type === nodes.paragraph && $at.parent.childCount === 0
  const start = isEmptyParagraph ? $at.before() : insertionPoint($at)
  if (isEmptyParagraph) tr.delete(start, $at.after())
  tr.insert(start, blocks)
  // De quoi écrire après un bloc placé à la fin du document.
  const end = start + blocks.reduce((size, block) => size + block.nodeSize, 0)
  if (!tr.doc.nodeAt(end)) tr.insert(end, nodes.paragraph.create())
  return start
}

/** Insère un élément dans la phrase à `pos`, ou dans un nouveau paragraphe si ce n'est pas une phrase. Le curseur se place après. */
export function insertInline(tr: Transaction, pos: number, node: Node) {
  const $pos = tr.doc.resolve(pos)
  if ($pos.parent.inlineContent) {
    const needsSpace = /[^\s([«]$/.test($pos.nodeBefore?.text ?? '')
    const marks = $pos.marks()
    tr.insert(pos, [...(needsSpace ? [schema.text(' ', marks)] : []), node.mark(marks)])
    tr.setSelection(TextSelection.create(tr.doc, pos + (needsSpace ? 2 : 1)))
  } else {
    const start = insertBlocks(tr, $pos, [nodes.paragraph.create(null, node)])
    tr.setSelection(TextSelection.create(tr.doc, start + 2))
  }
}

/**
 * Insère des sauts de page et place le curseur au début de la page qui les suit.
 * Dans une liste ou une citation, ils se placent après elle : on ne la coupe pas.
 */
const insertBreak = (blocks: () => Node[]): Command => (state, dispatch) => {
  const { tr } = state
  // Une image ou des cellules sélectionnées restent en place : le saut vient après elles.
  if (!(tr.selection instanceof NodeSelection || tr.selection instanceof CellSelection)) tr.deleteSelection()
  const $from = tr.selection instanceof NodeSelection ? tr.selection.$to : tr.selection.$from
  let pos: number
  if ($from.depth === 0) pos = $from.pos
  else if (!$from.parent.isTextblock || $from.depth > 1 || $from.parentOffset === $from.parent.content.size) pos = $from.after(1)
  else if ($from.parentOffset === 0) pos = $from.before(1)
  else {
    tr.split($from.pos)
    pos = $from.pos + 1
  }
  const inserted = blocks()
  tr.insert(pos, inserted)
  const after = pos + inserted.reduce((size, block) => size + block.nodeSize, 0)
  if (!tr.doc.nodeAt(after)) tr.insert(after, nodes.paragraph.create())
  tr.setSelection(Selection.near(tr.doc.resolve(after)))
  dispatch?.(tr.scrollIntoView())
  return true
}

export const insertPageBreak = insertBreak(() => [nodes.page_break.create()])

/** Insère une page vide et place le curseur à la suite. */
export const insertBlankPage = insertBreak(() => [nodes.page_break.create(), nodes.paragraph.create(), nodes.page_break.create()])

/** Retour arrière au début d'une page : retire le saut de page qui précède. */
export const deletePageBreakBefore: Command = (state, dispatch) => {
  const { $from, empty } = state.selection
  if (!empty || $from.depth !== 1 || $from.parentOffset > 0) return false
  const before = $from.before()
  if (state.doc.resolve(before).nodeBefore?.type !== nodes.page_break) return false
  dispatch?.(state.tr.delete(before - 1, before).scrollIntoView())
  return true
}

/** La marque de ce type au début de la sélection, ou celle du texte qu'on va taper. */
function activeMark(state: EditorState, type: MarkType) {
  const { empty, $from, from, to } = state.selection
  if (empty) return type.isInSet(state.storedMarks ?? $from.marks())
  let first: Node | null = null
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isText) first ??= node
    return !first
  })
  return first ? type.isInSet((first as Node).marks) : undefined
}

export const activeFont = (state: EditorState): FontId =>
  activeMark(state, marks.font_family)?.attrs.font ?? state.doc.attrs.font

export const activeFontSize = (state: EditorState): number =>
  activeMark(state, marks.font_size)?.attrs.size ?? state.doc.attrs.fontSize

/** Pose la marque sur la sélection ou sur le texte à venir ; `null` la retire. */
function setMark(type: MarkType, attrs: Attrs | null): Command {
  return (state, dispatch) => {
    const { empty, ranges } = state.selection
    const tr = state.tr
    if (empty) {
      if (attrs) tr.addStoredMark(type.create(attrs))
      else tr.removeStoredMark(type)
    } else {
      for (const { $from, $to } of ranges) {
        if (attrs) tr.addMark($from.pos, $to.pos, type.create(attrs))
        else tr.removeMark($from.pos, $to.pos, type)
      }
    }
    dispatch?.(tr)
    return true
  }
}

// Revenir à la valeur du document retire la marque : le texte suivra ensuite le document.
export const setFont =
  (font: FontId): Command =>
  (state, dispatch) =>
    setMark(marks.font_family, font === state.doc.attrs.font ? null : { font })(state, dispatch)

export const setFontSize =
  (size: number): Command =>
  (state, dispatch) =>
    setMark(marks.font_size, size === state.doc.attrs.fontSize ? null : { size })(state, dispatch)

/** Retire le gras, la police et le reste du texte sélectionné, mais garde ses liens. */
export const clearFormatting: Command = (state, dispatch) => {
  if (state.selection.empty) return false
  const { tr } = state
  for (const { $from, $to } of state.selection.ranges) {
    for (const mark of Object.values(marks)) {
      if (mark !== marks.link) tr.removeMark($from.pos, $to.pos, mark)
    }
  }
  dispatch?.(tr)
  return true
}

/** Change plusieurs réglages du document à la fois. */
export const setDocumentAttrs =
  (attrs: Attrs): Command =>
  (state, dispatch) => {
    const { tr } = state
    for (const [name, value] of Object.entries(attrs)) tr.setDocAttribute(name, value)
    dispatch?.(tr)
    return true
  }

/** Change un réglage de tout le document : police, taille, interligne, style de citation, feuille, en-tête et pied, ou page de garde. */
export function setDocumentAttr(
  name: 'font' | 'fontSize' | 'lineSpacing' | 'citationStyle' | 'sheet' | 'bands' | 'titlePage' | 'language',
  value: string | number | SheetSettings | Bands | TitlePage | null,
): Command {
  return (state, dispatch) => {
    dispatch?.(state.tr.setDocAttribute(name, value))
    return true
  }
}
