import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, TextSelection, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView, type NodeView } from 'prosemirror-view'
import { rawItems } from './outline'
import { schema } from './schema'

/** L'image d'un bloc LaTeX, telle que la compile Tectonic. */
export interface Drawing {
  src: string
  /** Rapport de la hauteur à la largeur, qui est celle du texte. */
  ratio: number
}

/** Un bloc à dessiner, avec ce qu'il faut savoir du texte qui le précède. */
export interface Sketch {
  latex: string
  /** Les commandes à exécuter avant lui : ses numéros et les commandes définies plus haut. */
  setup: string
}

/** `null` pour un bloc qui ne dessine rien, `failed` pour un bloc que LaTeX refuse. */
export type DrawingResult = Drawing | null | 'failed'

/** La page de garde d'un fichier `.tex` occupe une page entière, et le texte reprend sur la suivante. */
export const isFullPage = (node: Node) =>
  node.type === schema.nodes.latex_block && /^\s*\\begin\{titlepage\}/.test(node.textContent)

/** Elles ne dessinent rien, mais les blocs suivants peuvent en dépendre. */
const DEFINITION =
  /^\\(newcommand|renewcommand|providecommand|DeclareMathOperator|def|let|newenvironment|renewenvironment|definecolor|colorlet|tikzset|usetikzlibrary|pgfplotsset|setlength|newlength|newcolumntype|captionsetup|newtheorem|setcounter|graphicspath)\b/
/** Elles n'ont de sens que dans le document entier. */
const UNDRAWABLE =
  /\\(maketitle|appendix|input|include|bibliography|printbibliography|bibliographystyle|begin\{thebibliography\}|makeatletter)\b/

/** Le bloc à dessiner à chaque position du document. */
export function findSketches(doc: Node): Map<number, Sketch> {
  const sketches = new Map<number, Sketch>()
  const counts = { chapter: 0, section: 0, figure: 0, table: 0, equation: 0 }
  let definitions = ''
  doc.forEach((node, pos) => {
    if (node.type.name === 'heading' && node.attrs.numbered) {
      const isChapter = node.attrs.level === 1 && doc.attrs.hasChapters
      if (isChapter) Object.assign(counts, { section: 0, figure: 0, table: 0, equation: 0 }).chapter++
      else if (node.attrs.level === (doc.attrs.hasChapters ? 2 : 1)) counts.section++
    } else if (node.type === schema.nodes.latex_block) {
      const latex = node.textContent.trim()
      if (DEFINITION.test(latex)) definitions += `${latex}\n`
      else if (latex && !UNDRAWABLE.test(latex)) {
        const numbers = Object.entries(counts)
          .filter(([name]) => name !== 'chapter' || doc.attrs.hasChapters)
          .map(([name, count]) => `\\setcounter{${name}}{${count}}`)
        sketches.set(pos, { latex, setup: `${definitions}${numbers.join('')}` })
      }
      for (const { type } of rawItems(latex)) counts[type === 'table_figure' ? 'table' : type]++
    } else if (node.attrs.numbered) {
      if (node.type.name === 'figure') counts.figure++
      if (node.type.name === 'table_figure') counts.table++
      if (node.type.name === 'equation') counts.equation++
    }
    if (node.type.name === 'figure_row') node.forEach((figure) => (counts.figure += figure.attrs.numbered ? 1 : 0))
  })
  return sketches
}

/**
 * Un document dont chaque page contient un bloc, à la largeur du texte. Une figure n'y flotte pas : LaTeX
 * l'enverrait sur une autre page. `labels` donne leurs numéros aux renvois.
 */
export function sketchesToLatex(preamble: string, sketches: Sketch[], labels: ReadonlyMap<string, string>): string {
  const pages = sketches.map(
    ({ latex, setup }) => `\\begingroup
${setup}
\\begin{lrbox}{\\otexsketch}\\begin{minipage}${/^\\begin\{titlepage\}/.test(latex) ? '[t][\\textheight][s]' : ''}{\\textwidth}
${latex}
\\end{minipage}\\end{lrbox}
\\otexship
\\endgroup`,
  )
  const names = [...labels].map(([label, number]) => `\\expandafter\\gdef\\csname r@${label}\\endcsname{{${number}}{1}{}{}{}}`)
  return `${preamble}
\\nofiles
\\begin{document}
\\makeatletter
\\newsavebox{\\otexsketch}
\\let\\titlepage\\relax\\let\\endtitlepage\\relax
\\let\\newpage\\relax\\let\\clearpage\\relax\\let\\cleardoublepage\\relax
\\let\\thispagestyle\\@gobble\\let\\pagestyle\\@gobble\\let\\pagenumbering\\@gobble
\\def\\otexfloat#1{\\@ifnextchar[{\\otex@float{#1}}{\\otex@float{#1}[]}}
\\def\\otex@float#1[#2]{\\def\\@captype{#1}\\ignorespaces}
\\@for\\otexname:=figure,table\\do{%
  \\expandafter\\edef\\csname\\otexname\\endcsname{\\noexpand\\otexfloat{\\otexname}}%
  \\expandafter\\edef\\csname\\otexname*\\endcsname{\\noexpand\\otexfloat{\\otexname}}%
  \\expandafter\\let\\csname end\\otexname\\endcsname\\par
  \\expandafter\\let\\csname end\\otexname*\\endcsname\\par}
\\def\\otexship{\\hoffset0pt\\voffset0pt
  \\global\\pdfpagewidth\\dimexpr\\wd\\otexsketch+4pt\\relax
  \\global\\pdfpageheight\\dimexpr\\ht\\otexsketch+\\dp\\otexsketch+4pt\\relax
  \\shipout\\vbox{\\kern-1in\\kern2pt\\hbox{\\kern-1in\\kern2pt\\usebox{\\otexsketch}}}}
${names.join('\n')}
\\makeatother
${pages.join('\n')}
\\end{document}
`
}

const keyOf = ({ latex, setup }: Sketch) => `${setup}\n${latex}`

interface State {
  drawings: ReadonlyMap<string, DrawingResult>
  /** LaTeX dessine les blocs qui n'ont pas encore de résultat. */
  isWaiting: boolean
  sketches: Map<number, Sketch>
  decorations: DecorationSet
}
const key = new PluginKey<State>('latex-preview')

/** Vrai si un bloc a changé d'aspect, donc de hauteur. */
export const previewsChanged = (before: EditorState, after: EditorState) =>
  key.getState(before)?.decorations !== key.getState(after)?.decorations

/** Montre les schémas et les autres blocs LaTeX comme dans le PDF. Leur code revient quand le curseur y entre. */
export function latexPreviews(draw: (sketches: Sketch[]) => Promise<DrawingResult[] | null>): Plugin<State> {
  const decorate = (doc: Node, sketches: State['sketches'], drawings: State['drawings'], isWaiting: boolean, from: number) =>
    DecorationSet.create(
      doc,
      [...sketches].flatMap(([pos, sketch]) => {
        const end = pos + doc.nodeAt(pos)!.nodeSize
        const result = drawings.get(keyOf(sketch))
        if (result === undefined) return isWaiting ? [Decoration.node(pos, end, { class: 'waiting' }, { state: 'waiting' })] : []
        if (result === 'failed') return [Decoration.node(pos, end, { class: 'failed' }, { state: 'failed' })]
        // Le code revient quand le curseur y entre.
        return result && !(from > pos && from < end) ? [Decoration.node(pos, end, {}, { drawing: result })] : []
      }),
    )
  return new Plugin<State>({
    key,
    state: {
      init: (_, { doc, selection }) => {
        const sketches = findSketches(doc)
        return { drawings: new Map(), isWaiting: false, sketches, decorations: decorate(doc, sketches, new Map(), false, selection.from) }
      },
      apply: (tr, value) => {
        const news = tr.getMeta(key) as { isWaiting: boolean; drawings?: State['drawings'] } | undefined
        if (!news && !tr.docChanged && !tr.selectionSet) return value
        const drawings = news?.drawings ? new Map([...value.drawings, ...news.drawings]) : value.drawings
        const isWaiting = news?.isWaiting ?? value.isWaiting
        const sketches = tr.docChanged ? findSketches(tr.doc) : value.sketches
        const decorations = decorate(tr.doc, sketches, drawings, isWaiting, tr.selection.from)
        const [before, after] = [value.decorations.find(), decorations.find()]
        const isSame =
          !tr.docChanged &&
          before.length === after.length &&
          before.every(({ from, spec }, index) => from === after[index].from && spec.drawing === after[index].spec.drawing && spec.state === after[index].spec.state)
        return { drawings, isWaiting, sketches, decorations: isSame ? value.decorations : decorations }
      },
    },
    props: { decorations: (state) => key.getState(state)!.decorations },
    view: (view) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      let isDrawing = false
      const refresh = async () => {
        if (isDrawing) return
        const { sketches, drawings } = key.getState(view.state)!
        const missing = new Map([...sketches.values()].map((sketch) => [keyOf(sketch), sketch] as const).filter(([name]) => !drawings.has(name)))
        if (!missing.size) return
        isDrawing = true
        const doc = view.state.doc
        const tell = (news: { isWaiting: boolean; drawings?: State['drawings'] }) =>
          view.dispatch(view.state.tr.setMeta(key, news).setMeta('addToHistory', false))
        tell({ isWaiting: true })
        const results = await draw([...missing.values()]).catch(() => null)
        isDrawing = false
        if (view.isDestroyed) return
        tell({ isWaiting: false, drawings: results ? new Map([...missing.keys()].map((name, index) => [name, results[index]])) : undefined })
        if (view.state.doc !== doc) schedule()
      }
      const schedule = () => {
        clearTimeout(timer)
        timer = setTimeout(refresh, 700)
      }
      schedule()
      return {
        update: (_, previous) => {
          if (previous.doc !== view.state.doc) schedule()
        },
        destroy: () => clearTimeout(timer),
      }
    },
  })
}

export function latexBlockView(node: Node, view: EditorView, getPos: () => number | undefined, decorations: readonly Decoration[]): NodeView {
  const dom = document.createElement('div')
  dom.className = 'latex-block'
  const code = document.createElement('pre')
  const image = document.createElement('img')
  code.dataset.latexCode = ''
  code.spellcheck = false
  image.alt = 'Aperçu du bloc LaTeX. Cliquez pour modifier son code.'
  image.title = 'Cliquez pour modifier le code LaTeX'
  image.contentEditable = 'false'
  image.draggable = false
  dom.append(image, code)

  const show = (decorations: readonly Decoration[]) => {
    const drawing = decorations.map(({ spec }) => spec.drawing as Drawing | undefined).find(Boolean)
    dom.classList.toggle('drawn', !!drawing)
    if (!drawing || image.src === drawing.src) return
    image.src = drawing.src
    image.style.aspectRatio = String(1 / drawing.ratio)
  }
  show(decorations)
  image.addEventListener('mousedown', (event) => {
    event.preventDefault()
    const pos = getPos()
    if (pos === undefined) return
    view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, pos + 1)))
    view.focus()
  })

  return {
    dom,
    contentDOM: code,
    update: (next, decorations) => {
      if (next.type !== node.type) return false
      node = next
      show(decorations)
      return true
    },
    stopEvent: (event) => event.target === image,
    ignoreMutation: (mutation) => mutation.type !== 'selection' && !code.contains(mutation.target),
  }
}
