import { baseKeymap, chainCommands, exitCode, toggleMark } from 'prosemirror-commands'
import { history, redo, undo } from 'prosemirror-history'
import { inputRules, undoInputRule, wrappingInputRule } from 'prosemirror-inputrules'
import { keymap } from 'prosemirror-keymap'
import type { Node } from 'prosemirror-model'
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list'
import { Plugin, type Command } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { deletePageBreakBefore, insertPageBreak } from './commands'
import { getOutline } from './outline'
import { pagination, type Layout } from './pagination'
import { schema } from './schema'
import { FONTS, isFont, PX_PER_PT } from './typography'

const { nodes, marks } = schema

const lineBreak: Command = chainCommands(exitCode, (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView())
  return true
})

function numberDecorations(doc: Node) {
  return DecorationSet.create(
    doc,
    getOutline(doc)
      .filter((item) => item.number)
      .map((item) =>
        Decoration.node(item.pos, item.pos + doc.nodeAt(item.pos)!.nodeSize, {
          'data-number': item.level === 1 ? `Chapitre ${item.number}` : item.number,
        }),
      ),
  )
}

/** Affiche les numéros des titres sans les écrire dans le texte. */
const headingNumbers: Plugin<DecorationSet> = new Plugin({
  state: {
    init: (_, state) => numberDecorations(state.doc),
    apply: (tr, value) => (tr.docChanged ? numberDecorations(tr.doc) : value),
  },
  props: {
    decorations: (state) => headingNumbers.getState(state),
  },
})

/** Applique la police, la taille et l'interligne du document à toute la page. */
const documentStyle = new Plugin({
  props: {
    attributes: ({ doc }) => {
      const { font, fontSize, lineSpacing } = doc.attrs
      const family = FONTS[isFont(font) ? font : 'latin-modern-roman'].css
      // L'interligne simple de LaTeX vaut 1,2 fois la taille du texte.
      const lineHeight = lineSpacing === 1 ? 1.2 : lineSpacing
      return { style: `font-family: ${family}; font-size: ${fontSize * PX_PER_PT}px; line-height: ${lineHeight}` }
    },
  },
})

export const createPlugins = (onLayout: (layout: Layout) => void) => [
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
    Backspace: chainCommands(undoInputRule, deletePageBreakBefore),
    Enter: splitListItem(nodes.list_item),
    'Shift-Enter': lineBreak,
    Tab: sinkListItem(nodes.list_item),
    'Shift-Tab': liftListItem(nodes.list_item),
  }),
  keymap(baseKeymap),
  history(),
  headingNumbers,
  documentStyle,
  pagination(onLayout),
]
