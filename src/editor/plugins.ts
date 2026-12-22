import { baseKeymap, chainCommands, exitCode, toggleMark } from 'prosemirror-commands'
import { dropCursor } from 'prosemirror-dropcursor'
import { history, redo, undo } from 'prosemirror-history'
import { inputRules, undoInputRule, wrappingInputRule } from 'prosemirror-inputrules'
import { keymap } from 'prosemirror-keymap'
import type { Node } from 'prosemirror-model'
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list'
import { Plugin, type Command } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { deletePageBreakBefore, insertPageBreak } from './commands'
import { figures, leaveCaption, selectFigureFromCaption, stopAtCaptionEnd } from './figure'
import { figureRows } from './figure-row'
import { getFigureNumbers, getOutline } from './outline'
import { pagination, type Layout } from './pagination'
import { schema } from './schema'
import { breakCellLine, enterTable, nextCell, previousCell, tables } from './table'
import { FONTS, isFont, lineHeightOf, PX_PER_PT } from './typography'

const { nodes, marks } = schema

const lineBreak: Command = chainCommands(exitCode, (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView())
  return true
})

function numberDecorations(doc: Node) {
  const headings = getOutline(doc)
    .filter((item) => item.number)
    .map((item) =>
      Decoration.node(item.pos, item.pos + doc.nodeAt(item.pos)!.nodeSize, {
        'data-number': item.level === 1 ? `Chapitre ${item.number}` : item.number,
      }),
    )
  const numbers = new Map(
    (['figure', 'table_figure'] as const).flatMap((type) =>
      [...getFigureNumbers(doc, type)].map(([pos, number]) => [pos, `${type === 'figure' ? 'Figure' : 'Tableau'} ${number}`]),
    ),
  )
  const captions: Decoration[] = []
  doc.descendants((node, pos) => {
    if (node.type !== nodes.figure && node.type !== nodes.table_figure) return node.type === nodes.figure_row
    const caption = node.firstChild!
    const number = numbers.get(pos)
    captions.push(
      Decoration.node(pos + 1, pos + 1 + caption.nodeSize, {
        ...(number && { 'data-number': number }),
        ...(!caption.childCount && { class: 'empty' }),
      }),
    )
    return false
  })
  return DecorationSet.create(doc, [...headings, ...captions])
}

/** Affiche les numéros des titres, des figures et des tableaux sans les écrire dans le texte. */
const numbering: Plugin<DecorationSet> = new Plugin({
  state: {
    init: (_, state) => numberDecorations(state.doc),
    apply: (tr, value) => (tr.docChanged ? numberDecorations(tr.doc) : value),
  },
  props: {
    decorations: (state) => numbering.getState(state),
  },
})

/** Garde de quoi écrire après une image ou un tableau placé, collé ou déposé à la fin du document. */
const lastParagraph = new Plugin({
  appendTransaction: (transactions, _, { doc, tr }) => {
    const { figure, figure_row, table_figure, paragraph } = nodes
    const isStuck = [figure, figure_row, table_figure].some((type) => type === doc.lastChild!.type)
    return isStuck && transactions.some((change) => change.docChanged) ? tr.insert(doc.content.size, paragraph.create()) : null
  },
})

/** Applique la police, la taille et l'interligne du document à toute la page. */
const documentStyle = new Plugin({
  props: {
    attributes: ({ doc }) => {
      const { font, fontSize, lineSpacing } = doc.attrs
      const family = FONTS[isFont(font) ? font : 'latin-modern-roman'].css
      const size = fontSize * PX_PER_PT
      return { style: `font-family: ${family}; font-size: ${size}px; line-height: ${lineHeightOf(lineSpacing)}` }
    },
  },
})

export const createPlugins = (onLayout: (layout: Layout) => void, onError: (message: string) => void) => [
  inputRules({
    rules: [
      // « - » ou « * » puis espace : liste à puces. « 1. » puis espace : liste numérotée.
      wrappingInputRule(/^\s*([-*])\s$/, nodes.bullet_list),
      wrappingInputRule(/^\s*1\.\s$/, nodes.ordered_list),
    ],
  }),
  keymap({
    'Mod-z': undo,
    'Mod-y': redo,
    'Shift-Mod-z': redo,
    'Mod-b': toggleMark(marks.strong),
    'Mod-i': toggleMark(marks.em),
    'Mod-u': toggleMark(marks.underline),
    'Mod-Enter': insertPageBreak,
    Backspace: chainCommands(undoInputRule, deletePageBreakBefore, selectFigureFromCaption),
    Delete: stopAtCaptionEnd,
    Enter: chainCommands(enterTable, leaveCaption, breakCellLine, splitListItem(nodes.list_item)),
    'Shift-Enter': lineBreak,
    Tab: chainCommands(nextCell, sinkListItem(nodes.list_item)),
    'Shift-Tab': chainCommands(previousCell, liftListItem(nodes.list_item)),
  }),
  keymap(baseKeymap),
  history(),
  numbering,
  figureRows(),
  figures(onError),
  dropCursor({ color: 'var(--accent)', width: 2, class: 'drop-line' }),
  tables(),
  lastParagraph,
  documentStyle,
  pagination(onLayout),
].flat()
