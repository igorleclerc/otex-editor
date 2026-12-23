import { baseKeymap, chainCommands, exitCode, toggleMark } from 'prosemirror-commands'
import { dropCursor } from 'prosemirror-dropcursor'
import { history, redo, undo } from 'prosemirror-history'
import { inputRules, undoInputRule, wrappingInputRule } from 'prosemirror-inputrules'
import { keymap } from 'prosemirror-keymap'
import type { Node } from 'prosemirror-model'
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list'
import { Plugin, type Command } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { citations } from './citation'
import { deletePageBreakBefore, insertPageBreak } from './commands'
import { contentsLinks } from './contents'
import { contents, contentsView } from './contents-view'
import { crossReferences } from './cross-reference'
import { crossReferenceTexts, crossReferenceView } from './cross-reference-view'
import { equations } from './equation'
import { equationView } from './equation-view'
import { figures, leaveCaption, stopAtCaptionEnd, stopAtCaptionStart } from './figure'
import { figureRows } from './figure-row'
import {
  backspaceFootnote,
  deleteBeforeFootnote,
  footnotes,
  insertFootnote,
  leaveFootnote,
  skipFootnote,
} from './footnote'
import { closeLatex, latexBlockView, latexInlineView, openLatex, selectLatexBeside, latexPreviews, type DrawingResult, type Sketch } from './latex-preview'
import { links } from './link'
import { getNumbers, getOutline } from './outline'
import { pagesBefore, pagination, type Layout } from './pagination'
import { captionName, FACES, layoutOf, layoutStyle } from './page-layout'
import { bibliographyView, citationView } from './reference-views'
import { references } from './references'
import { schema } from './schema'
import { sheetOf, sheetTop } from './sheet'
import { search } from './search'
import { spelling, type Speller } from './spelling'
import { breakCellLine, enterTable, nextCell, previousCell, tables } from './table'
import { FONTS, isFont, lineHeightOf, NOTE_SCALE, PX_PER_PT } from './typography'

const { nodes, marks } = schema

const lineBreak: Command = chainCommands(exitCode, (state, dispatch) => {
  dispatch?.(state.tr.replaceSelectionWith(nodes.hard_break.create()).scrollIntoView())
  return true
})

function numberDecorations(doc: Node) {
  const layout = layoutOf(doc.attrs)
  // Certains fichiers mettent le numéro du chapitre sur la ligne de son titre.
  const hasChapters = doc.attrs.hasChapters && layout?.headings[0].number !== null
  const headings = getOutline(doc)
    .filter((item) => item.number)
    .map((item) =>
      Decoration.node(item.pos, item.pos + doc.nodeAt(item.pos)!.nodeSize, {
        'data-number': item.level === 1 && hasChapters ? `${doc.attrs.language === 'fr' ? 'Chapitre' : 'Chapter'} ${item.number}` : item.number,
        ...(!hasChapters && { class: 'section' }),
      }),
    )
  const numbers = new Map(
    (['figure', 'table_figure'] as const).flatMap((type) =>
      [...getNumbers(doc, type)].map(([pos, number]) => [pos, `${captionName(type === 'figure' ? 'figure' : 'table', doc.attrs)} ${number}`]),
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
  const equations = [...getNumbers(doc, 'equation')].map(([pos, number]) =>
    Decoration.node(pos, pos + 1, { 'data-number': `(${number})` }),
  )
  return DecorationSet.create(doc, [...headings, ...captions, ...equations])
}

/** Affiche les numéros des titres, des figures, des tableaux et des équations sans les écrire dans le texte. */
const numbering: Plugin<DecorationSet> = new Plugin({
  state: {
    init: (_, state) => numberDecorations(state.doc),
    apply: (tr, value) => (tr.docChanged ? numberDecorations(tr.doc) : value),
  },
  props: {
    decorations: (state) => numbering.getState(state),
  },
})

/** Garde de quoi écrire après une image, un tableau, une équation ou la liste des références à la fin du document. */
const lastParagraph = new Plugin({
  appendTransaction: (transactions, _, { doc, tr }) => {
    const { figure, figure_row, table_figure, equation, bibliography, contents, latex_block, part_edge, paragraph } = nodes
    const isStuck = [figure, figure_row, table_figure, equation, bibliography, contents, latex_block, part_edge].some((type) => type === doc.lastChild!.type)
    return isStuck && transactions.some((change) => change.docChanged) ? tr.insert(doc.content.size, paragraph.create()) : null
  },
})

/** Applique la police, la taille et l'interligne du document à toute la page, et laisse la place de la page de garde. */
const documentStyle = new Plugin({
  props: {
    attributes: ({ doc }): Record<string, string> => {
      const sheet = sheetOf(doc.attrs)
      const top = sheet.top + sheetTop(sheet, pagesBefore(doc))
      const place = `--text-height: ${sheet.textHeight}px; padding: ${top}px ${sheet.right}px ${sheet.bottom}px ${sheet.left}px`
      const layout = layoutOf(doc.attrs)
      if (layout) {
        const { face, text, note } = layout
        return {
          class: `laid-out${note.isRaised ? ' raised-notes' : ''}`,
          lang: doc.attrs.language,
          style: `font-family: ${FACES[face].css}; font-size: ${text.size}px; line-height: ${text.line / text.size}; ${layoutStyle(layout)}; ${place}`,
        }
      }
      const { font, fontSize, lineSpacing } = doc.attrs
      const family = FONTS[isFont(font) ? font : 'latin-modern-roman'].css
      const size = fontSize * PX_PER_PT
      return { lang: doc.attrs.language, style: `font-family: ${family}; font-size: ${size}px; line-height: ${lineHeightOf(lineSpacing)}; --note-size: ${size * NOTE_SCALE}px; ${place}` }
    },
  },
})

interface Handlers {
  onLayout: (layout: Layout) => void
  onError: (message: string) => void
  /** L'utilisateur veut modifier l'équation sélectionnée. */
  onEditEquation: () => void
  /** L'utilisateur veut voir une source, ou toutes. */
  onOpenSource: (key?: string) => void
  /** L'utilisateur veut voir ce que désigne un renvoi ou une ligne de la table des matières. */
  onGoTo: (pos: number) => void
  /** L'utilisateur veut changer la cible du renvoi sélectionné. */
  onEditCrossReference: () => void
  /** L'utilisateur ouvre un lien. */
  onOpenLink: (href: string) => void
  /** Dessine des blocs LaTeX avec les réglages du fichier. */
  onDrawLatex: (sketches: Sketch[]) => Promise<DrawingResult[] | null>
  speller: Speller
}

export const createPlugins = ({
  onLayout,
  onError,
  onEditEquation,
  onOpenSource,
  onGoTo,
  onEditCrossReference,
  onOpenLink,
  onDrawLatex,
  speller,
}: Handlers) => [
  inputRules({
    rules: [
      // « - » ou « * » puis espace : liste à puces. « 1. » puis espace : liste numérotée.
      wrappingInputRule(/^\s*([-*])\s$/, nodes.bullet_list),
      wrappingInputRule(/^\s*1\.\s$/, nodes.ordered_list),
    ],
  }),
  // Avant les raccourcis : Entrée ouvre l'équation ou la citation sélectionnée.
  equations(onEditEquation),
  citations(onOpenSource),
  contentsLinks(onGoTo),
  crossReferences({ goTo: onGoTo, edit: onEditCrossReference }),
  keymap({
    'Mod-z': undo,
    'Mod-y': redo,
    'Shift-Mod-z': redo,
    'Mod-b': toggleMark(marks.strong),
    'Mod-i': toggleMark(marks.em),
    'Mod-u': toggleMark(marks.underline),
    'Mod-Enter': insertPageBreak,
    Backspace: chainCommands(undoInputRule, selectLatexBeside(-1), backspaceFootnote, deletePageBreakBefore, stopAtCaptionStart),
    Delete: chainCommands(selectLatexBeside(1), deleteBeforeFootnote, stopAtCaptionEnd),
    ArrowLeft: skipFootnote(-1),
    ArrowRight: skipFootnote(1),
    Escape: chainCommands(leaveFootnote, closeLatex),
    'Mod-Alt-f': insertFootnote,
    Enter: chainCommands(leaveFootnote, openLatex, enterTable, leaveCaption, breakCellLine, splitListItem(nodes.list_item)),
    'Shift-Enter': lineBreak,
    Tab: chainCommands(nextCell, sinkListItem(nodes.list_item)),
    'Shift-Tab': chainCommands(previousCell, liftListItem(nodes.list_item)),
  }),
  keymap(baseKeymap),
  history(),
  numbering,
  new Plugin({
    props: {
      nodeViews: {
        equation: equationView,
        inline_equation: equationView,
        latex_inline: latexInlineView,
        latex_block: latexBlockView,
        citation: citationView,
        bibliography: bibliographyView,
        contents: contentsView,
        cross_reference: crossReferenceView,
      },
    },
  }),
  references(),
  contents(),
  latexPreviews(onDrawLatex),
  crossReferenceTexts(),
  links(onOpenLink),
  footnotes(),
  figureRows(),
  figures(onError),
  dropCursor({ color: 'var(--accent)', width: 2, class: 'drop-line' }),
  tables(),
  lastParagraph,
  spelling(speller),
  search(),
  documentStyle,
  pagination(onLayout),
].flat()
