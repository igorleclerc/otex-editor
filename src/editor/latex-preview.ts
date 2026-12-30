import { t } from '../i18n/index.svelte'
import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, PluginKey, TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView, type NodeView } from 'prosemirror-view'
import type { LatexSettings } from './from-tex'
import { inlineText, paint, toDom, type PaintContext, type Painted, type Painting } from './latex-paint'
import { noDefinitions } from './latex-macros'
import { rawItems } from './outline'
import { createSpacer } from './page-spacer'
import { citationId, referencesKey, type Known, type References } from './references'
import { captionName, layoutOf } from './page-layout'
import { PX_PER_PT } from './typography'
import { schema } from './schema'
import { sheetOf } from './sheet'
import { describe, labelId, numberOf, targetsById, withWord, type Targets } from './targets'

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
  node.type === schema.nodes.latex_block && (node.attrs.isTitlePage || /^\s*\\begin\{titlepage\}/.test(node.textContent))

/** Elles ne dessinent rien, mais les blocs suivants peuvent en dépendre. */
const DEFINITION =
  /^\\(newcommand|renewcommand|providecommand|DeclareMathOperator|def|let|newenvironment|renewenvironment|definecolor|colorlet|tikzset|usetikzlibrary|pgfplotsset|setlength|newlength|newcolumntype|captionsetup|newtheorem|setcounter|graphicspath)\b/
/** Elles n'ont de sens que dans le document entier. */
const UNDRAWABLE =
  /\\(maketitle|appendix|input|include|bibliography|printbibliography|bibliographystyle|begin\{thebibliography\}|makeatletter)\b/

/** Un bloc LaTeX : ce qu'on en montre tout de suite, et ce que LaTeX doit dessiner à sa place. */
interface Block {
  painting: Painting | null
  sketch: Sketch | null
}

const NO_SETTINGS: LatexSettings = { definitions: noDefinitions(), pictures: new Map(), isFrench: true, hasTitlePage: false }

/** Ce qu'un passage reprend du reste du document. */
type Lookups = Pick<PaintContext, 'reference' | 'citation'>
const NO_LOOKUPS: Lookups = { reference: () => '…', citation: () => null }

function lookupsOf(doc: Node, references: References | undefined): Lookups {
  let targets: Targets | undefined
  return {
    reference: (label, command) => {
      targets ??= targetsById(doc)
      const target = targets.get(labelId(label))
      const shown = describe(target, /^[ac]ref$/i.test(command) ? 'label' : 'number')
      if (!shown) return null
      return shown.shows === 'number' ? withWord(shown.word, command === 'eqref' || target!.kind !== 'equation' ? numberOf(target!) : target!.number) : '…'
    },
    citation: (items) => references?.citations.get(citationId(items)) ?? null,
  }
}

/** Garde ce qui est déjà dessiné, tant que ce qu'il cite n'a pas changé. */
class Paintings {
  readonly #known = new Map<string, { painting: Painting | null; uses: (lookups: Lookups) => string }>()
  constructor(readonly settings: LatexSettings) {}

  get(latex: string, setup: string, context: Omit<PaintContext, 'definitions' | 'pictures' | keyof Lookups>, lookups: Lookups, isInline: boolean): Painting | null {
    const key = `${isInline} ${context.isFrench}\n${setup}\n${context.fontSize} ${context.textWidth} ${Object.values(context.captionNames)}\n${latex}`
    const known = this.#known.get(key)
    if (known && known.uses(lookups) === known.uses(NO_LOOKUPS)) return known.painting
    const asked: ((lookups: Lookups) => unknown)[] = []
    const painting = paint(latex, {
      ...this.settings,
      ...context,
      reference: (label, command) => {
        asked.push(({ reference }) => reference(label, command))
        return lookups.reference(label, command)
      },
      citation: (items) => {
        asked.push(({ citation }) => citation(items))
        return lookups.citation(items)
      },
    }, isInline)
    const answer = JSON.stringify(asked.map((ask) => ask(lookups)))
    this.#known.set(key, { painting, uses: (now) => (now === NO_LOOKUPS ? answer : JSON.stringify(asked.map((ask) => ask(now)))) })
    return painting
  }
}

const known = new WeakMap<LatexSettings, Paintings>()

/** Un même document se lit plusieurs fois à l'ouverture : ce qui est dessiné sert à chaque fois. */
function paintingsOf(settings: LatexSettings): Paintings {
  let paintings = known.get(settings)
  if (!paintings) known.set(settings, (paintings = new Paintings(settings)))
  return paintings
}

/** La taille du texte et le nom des légendes. */
function lookOf(doc: Node) {
  const layout = layoutOf(doc.attrs)
  return {
    fontSize: layout ? layout.text.size / PX_PER_PT : (doc.attrs.fontSize as number),
    isFrench: doc.attrs.language === 'fr',
    captionNames: { figure: captionName('figure', doc.attrs), table: captionName('table', doc.attrs) },
  }
}

/** Les blocs LaTeX du document, d'après leur position. */
function readBlocks(doc: Node, paintings: Paintings, lookups: Lookups): Map<number, Block> {
  const blocks = new Map<number, Block>()
  const counts = { chapter: 0, section: 0, figure: 0, table: 0, equation: 0 }
  const look = lookOf(doc)
  const { textWidth, textHeight } = sheetOf(doc.attrs)
  let definitions = ''
  doc.forEach((node, pos) => {
    if (node.type.name === 'heading' && node.attrs.numbered) {
      const isChapter = node.attrs.level === 1 && doc.attrs.hasChapters
      if (isChapter) Object.assign(counts, { section: 0, figure: 0, table: 0, equation: 0 }).chapter++
      else if (node.attrs.level === (doc.attrs.hasChapters ? 2 : 1)) counts.section++
    } else if (node.type === schema.nodes.latex_block) {
      const latex = node.textContent.trim()
      const numbers = Object.entries(counts)
        .filter(([name]) => name !== 'chapter' || doc.attrs.hasChapters)
        .map(([name, count]) => `\\setcounter{${name}}{${count}}`)
      const setup = `${definitions}${numbers.join('')}`
      const next = { ...counts }
      const nextNumber: PaintContext['nextNumber'] = (kind) => `${next.chapter ? `${next.chapter}.` : ''}${++next[kind]}`
      const painting = paintings.get(`${definitions}${latex}`, setup, { ...look, textWidth, textHeight, nextNumber }, lookups, false)
      const isDefinition = DEFINITION.test(latex)
      if (isDefinition) definitions += `${latex}\n`
      const isDrawable = latex && !isDefinition && !UNDRAWABLE.test(latex) && !painting?.isExact
      blocks.set(pos, { painting, sketch: isDrawable ? { latex, setup } : null })
      for (const { type } of rawItems(latex)) counts[type === 'table_figure' ? 'table' : type]++
    } else if (node.attrs.numbered) {
      if (node.type.name === 'figure') counts.figure++
      if (node.type.name === 'table_figure') counts.table++
      if (node.type.name === 'equation') counts.equation++
    }
    if (node.type.name === 'figure_row') node.forEach((figure) => (counts.figure += figure.attrs.numbered ? 1 : 0))
  })
  return blocks
}

/** Les blocs que seul LaTeX sait dessiner. */
export const findSketches = (doc: Node, settings = NO_SETTINGS): Sketch[] =>
  [...readBlocks(doc, paintingsOf(settings), NO_LOOKUPS).values()].flatMap(({ sketch }) => sketch ?? [])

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

export const keyOf = ({ latex, setup }: Sketch) => `${setup}\n${latex}`

/** Ce que la vue d'un passage LaTeX doit montrer. */
interface LatexSpec {
  painting?: Painting | null
  drawing?: Drawing
  state?: 'waiting' | 'failed' | 'refused'
  /** Rang du paragraphe ou de la ligne qui passe à la page suivante, donné par la pagination. */
  entry?: number
}

interface State {
  paintings: Paintings
  drawings: ReadonlyMap<string, DrawingResult>
  /** L'auteur n'est pas de confiance : LaTeX ne dessinera rien. */
  isRefused: boolean
  /** Le bloc dont l'auteur a demandé le code. */
  open: number | null
  blocks: Map<number, Block>
  decorations: DecorationSet
}
interface News {
  drawings?: ReadonlyMap<string, DrawingResult>
  isRefused?: boolean
  open?: number
}
const key = new PluginKey<State>('latex-preview')

/** Montre le code du bloc LaTeX sélectionné. */
export const openLatex: Command = ({ doc, selection, tr }, dispatch) => {
  if (!(selection instanceof NodeSelection) || selection.node.type !== schema.nodes.latex_block) return false
  dispatch?.(tr.setSelection(TextSelection.create(doc, selection.from + 1)).setMeta(key, { open: selection.from } satisfies News))
  return true
}

/** Montre le code où tombe une sélection demandée par l'application, comme un résultat de recherche. */
export function revealLatex(tr: Transaction): Transaction {
  const { $from } = tr.selection
  return $from.parent.type === schema.nodes.latex_block ? tr.setMeta(key, { open: $from.before() } satisfies News) : tr
}

/** Cache de nouveau le code du bloc où se trouve le curseur. */
export const closeLatex: Command = ({ doc, selection: { $from }, tr }, dispatch) => {
  if ($from.parent.type !== schema.nodes.latex_block) return false
  dispatch?.(tr.setSelection(NodeSelection.create(doc, $from.before())))
  return true
}

/** Effacer au bord d'un bloc LaTeX le sélectionne : sinon, le texte voisin rejoindrait son code sans qu'on le voie. */
export const selectLatexBeside =
  (direction: 1 | -1): Command =>
  ({ doc, selection, tr }, dispatch) => {
    const { $from, empty } = selection
    if (!(selection instanceof TextSelection) || !empty || $from.depth !== 1) return false
    if ($from.parentOffset !== (direction < 0 ? 0 : $from.parent.content.size)) return false
    const isInside = $from.parent.type === schema.nodes.latex_block
    const beside = doc.maybeChild($from.index(0) + direction)
    if (!beside || !(isInside || beside.type === schema.nodes.latex_block)) return false
    // Le code ouvert n'avale pas non plus le paragraphe voisin.
    if (isInside) return true
    dispatch?.(tr.setSelection(NodeSelection.create(doc, direction < 0 ? $from.before() - beside.nodeSize : $from.after())).scrollIntoView())
    return true
  }

export const latexSettings = (state: EditorState) => key.getState(state)!.paintings.settings

/** Vrai si un bloc a changé d'aspect, donc de hauteur. */
export function previewsChanged(before: EditorState, after: EditorState): boolean {
  const [old, now] = [before, after].map((state) => key.getState(state)?.decorations)
  if (old === now) return false
  // Sans autre changement, le plugin garde les mêmes décorations.
  if (!old || !now || before.doc === after.doc) return true
  const [olds, nows] = [old.find(), now.find()]
  // Une frappe déplace les blocs, sans rien changer à ce qu'ils montrent.
  return (
    olds.length !== nows.length ||
    olds.some(({ spec }, index) => {
      const next = nows[index].spec
      return spec.drawing !== next.drawing || spec.state !== next.state || spec.painting !== next.painting
    })
  )
}

/** Montre les passages LaTeX mis en forme, tout de suite. Le code ne revient que si l'auteur le demande. */
export function latexPreviews(draw: (sketches: Sketch[]) => Promise<DrawingResult[] | null>): Plugin<State> {
  const decorate = (doc: Node, state: Omit<State, 'decorations'>, lookups: Lookups) => {
    const { paintings, drawings, isRefused, open, blocks } = state
    const decorations: Decoration[] = []
    doc.descendants((node, pos) => {
      const end = pos + node.nodeSize
      if (node.type === schema.nodes.latex_inline) {
        const painting = paintings.get(node.attrs.latex, '', { ...lookOf(doc), textWidth: 0, textHeight: 0, nextNumber: () => '' }, lookups, true)
        decorations.push(Decoration.node(pos, end, {}, { painting } satisfies LatexSpec))
      }
      if (node.type !== schema.nodes.latex_block || pos === open) return
      const { painting = null, sketch = null } = blocks.get(pos) ?? {}
      const result = sketch ? drawings.get(keyOf(sketch)) : null
      decorations.push(
        Decoration.node(pos, end, {}, {
          painting,
          ...(result && result !== 'failed' && { drawing: result }),
          ...(sketch && { state: result === 'failed' ? 'failed' : isRefused ? 'refused' : 'waiting' }),
        } satisfies LatexSpec),
      )
    })
    return DecorationSet.create(doc, decorations)
  }
  const complete = (doc: Node, state: Omit<State, 'blocks' | 'decorations'>, references: References | undefined): State => {
    const lookups = lookupsOf(doc, references)
    const blocks = readBlocks(doc, state.paintings, lookups)
    return { ...state, blocks, decorations: decorate(doc, { ...state, blocks }, lookups) }
  }
  return new Plugin<State>({
    key,
    state: {
      // Les commandes du fichier, et les schémas déjà dessinés un autre jour.
      init: (config, state) => {
        const { latex = NO_SETTINGS, drawings = new Map() } = config as Known
        return complete(state.doc, { paintings: paintingsOf(latex), drawings, isRefused: false, open: null }, referencesKey.getState(state)?.references)
      },
      apply: (tr, value, before, after) => {
        const news = tr.getMeta(key) as News | undefined
        const references = referencesKey.getState(after)?.references
        const isCiting = references !== referencesKey.getState(before)?.references
        if (!news && !tr.docChanged && !tr.selectionSet && !isCiting) return value
        const { $from, $to } = tr.selection
        const inside = $from.sameParent($to) && $from.parent.type === schema.nodes.latex_block ? $from.before() : null
        const opened = news?.open ?? (value.open === null ? null : tr.mapping.map(value.open))
        const next = complete(tr.doc, {
          open: inside === opened ? inside : null,
          paintings: value.paintings,
          drawings: news?.drawings ? new Map([...value.drawings, ...news.drawings]) : value.drawings,
          isRefused: news?.isRefused ?? value.isRefused,
        }, references)
        const [old, now] = [value.decorations.find(), next.decorations.find()]
        const isSame =
          !tr.docChanged &&
          old.length === now.length &&
          old.every(({ from, spec }, index) => {
            const other = now[index]
            return from === other.from && spec.drawing === other.spec.drawing && spec.state === other.spec.state && spec.painting === other.spec.painting
          })
        return isSame ? { ...next, decorations: value.decorations } : next
      },
    },
    // Un clic à côté d'un bloc, une flèche ou le navigateur y place la sélection : le bloc se sélectionne, sans montrer son code.
    appendTransaction: (_, __, state) => {
      const { $from, $to } = state.selection
      if (!$from.sameParent($to) || $from.parent.type !== schema.nodes.latex_block || key.getState(state)!.open === $from.before()) return null
      return state.tr.setSelection(NodeSelection.create(state.doc, $from.before()))
    },
    props: {
      decorations: (state) => key.getState(state)!.decorations,
      // Une frappe ne doit pas remplacer un bloc entier.
      handleTextInput: ({ state: { selection } }) => selection instanceof NodeSelection && selection.node.type === schema.nodes.latex_block,
    },
    view: (view) => {
      let timer: ReturnType<typeof setTimeout> | undefined
      let isDrawing = false
      const refresh = async () => {
        if (isDrawing) return
        const { blocks, drawings, paintings } = key.getState(view.state)!
        const sketches = [...blocks.values()].flatMap(({ sketch }) => sketch ?? [])
        const missing = new Map(sketches.map((sketch) => [keyOf(sketch), sketch] as const).filter(([name]) => !drawings.has(name)))
        if (!missing.size) return
        isDrawing = true
        const { doc } = view.state
        const results = await draw([...missing.values()]).catch(() => null)
        isDrawing = false
        if (view.isDestroyed) return
        // Un autre document est ouvert : ces dessins ne sont pas les siens.
        const isStale = key.getState(view.state)!.paintings !== paintings
        if (!isStale) {
          const news: News = results ? { isRefused: false, drawings: new Map([...missing.keys()].map((name, index) => [name, results[index]])) } : { isRefused: true }
          view.dispatch(view.state.tr.setMeta(key, news).setMeta('addToHistory', false))
        }
        if (isStale || view.state.doc !== doc) schedule()
      }
      const schedule = (delay = 700) => {
        clearTimeout(timer)
        timer = setTimeout(refresh, delay)
      }
      schedule()
      return {
        update: (_, previous) => {
          const isNew = key.getState(previous)!.paintings !== key.getState(view.state)!.paintings
          // Un document qui s'ouvre n'attend pas la fin d'une frappe.
          if (isNew) schedule(50)
          else if (previous.doc !== view.state.doc) schedule()
        },
        destroy: () => clearTimeout(timer),
      }
    },
  })
}

const unreadable = (): Painted => ({ tag: 'div', class: 'chip', children: [t('Passage LaTeX que la page ne sait pas montrer')] })

const PARTS = '.par, tr:not(.sizes, .page-spacer), figcaption, li, pre, .equation'

/** Les paragraphes et les lignes de tableau d'un bloc, entre lesquels une page peut finir. */
export const partsOf = (dom: HTMLElement): HTMLElement[] => {
  const painted = dom.querySelector('.painted')
  return painted ? [...painted.querySelectorAll<HTMLElement>(PARTS)].filter((part) => !part.parentElement!.closest(PARTS)) : []
}

export function latexBlockView(node: Node, view: EditorView, getPos: () => number | undefined, decorations: readonly Decoration[]): NodeView {
  const dom = document.createElement('div')
  dom.className = 'latex-block'
  const code = document.createElement('pre')
  const painted = document.createElement('div')
  code.dataset.latexCode = ''
  code.spellcheck = false
  painted.title = t('Double-cliquez pour modifier le code LaTeX')
  painted.contentEditable = 'false'
  dom.append(painted, code)
  let shown = ''
  let painting: Painting | null | undefined
  let drawing: Drawing | undefined

  const show = (decorations: readonly Decoration[]) => {
    const specs = decorations.map(({ spec }) => spec as LatexSpec)
    const spec = specs.find((spec) => spec.painting !== undefined)
    const isDrawn = !!spec
    dom.classList.toggle('drawn', isDrawn)
    for (const state of ['waiting', 'failed', 'refused']) dom.classList.toggle(state, spec?.state === state)
    if (!isDrawn) return
    const breaks = specs.flatMap(({ entry }) => entry ?? []).sort((a, b) => a - b)
    if (spec.painting === painting && spec.drawing === drawing && breaks.join() === shown) return
    painting = spec.painting
    drawing = spec.drawing
    shown = breaks.join()
    painted.className = `painted${drawing ? ' image' : painting?.isFullPage ? ' full-page' : ''}`
    if (drawing) {
      const image = document.createElement('img')
      image.alt = t('Aperçu du bloc LaTeX. Double-cliquez pour modifier son code.')
      image.draggable = false
      image.src = drawing.src
      image.style.aspectRatio = String(1 / drawing.ratio)
      painted.replaceChildren(image)
      return
    }
    painted.replaceChildren(...(painting?.children ?? [unreadable()]).map(toDom))
    const parts = partsOf(dom)
    for (const index of breaks) {
      const part = parts[index]
      part?.before(createSpacer({ inline: false, columns: part instanceof HTMLTableRowElement ? 99 : undefined }))
    }
  }
  show(decorations)
  /** Un clic sélectionne le bloc entier ; un second montre son code. */
  painted.addEventListener('mousedown', (event) => {
    event.preventDefault()
    const pos = getPos()
    if (pos === undefined || event.button) return
    const { doc, tr, selection } = view.state
    // Le premier des deux clics a pu tomber sur ce que la page vient de remplacer.
    const isSelected = selection instanceof NodeSelection && selection.from === pos
    view.dispatch(tr.setSelection(NodeSelection.create(doc, pos)))
    if (event.detail > 1 && isSelected) openLatex(view.state, view.dispatch)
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
    stopEvent: (event) => painted.contains(event.target as globalThis.Node),
    ignoreMutation: (mutation) => mutation.type !== 'selection' && !code.contains(mutation.target),
  }
}

/** Une commande LaTeX dans une phrase, mise en forme. Un double clic montre son code, qui se modifie sur place. */
export function latexInlineView(node: Node, view: EditorView, getPos: () => number | undefined, decorations: readonly Decoration[]): NodeView {
  const dom = document.createElement('span')
  const painted = document.createElement('span')
  const field = document.createElement('input')
  dom.className = 'latex-inline'
  dom.contentEditable = 'false'
  painted.className = 'painted'
  field.spellcheck = false
  field.setAttribute('aria-label', t('Commande LaTeX'))
  dom.append(painted, field)

  const shown = () => (node.attrs.latex as string).trimEnd().replace(/\s+/g, ' ')
  const fit = () => (field.style.width = `calc(${field.value.length + 0.5}ch + 8px)`)
  const fill = () => {
    field.value = shown()
    fit()
  }
  let painting: Painting | null | undefined
  const show = (decorations: readonly Decoration[]) => {
    const next = decorations.map(({ spec }) => (spec as LatexSpec).painting).find((painting) => painting !== undefined)
    if (next === undefined || next === painting) return
    painting = next
    painted.title = shown()
    painted.replaceChildren(...(painting ? painting.children.map(toDom) : [shown()]))
  }
  fill()
  show(decorations)

  const commit = () => {
    dom.classList.remove('editing')
    const pos = getPos()
    if (pos === undefined || field.value === shown()) return
    const { tr } = view.state
    // La fin de la ligne termine un commentaire : sans elle, il avalerait la suite.
    const latex = field.value + (node.attrs.latex as string).match(/\s*$/)![0]
    const text = inlineText(latex, latexSettings(view.state))
    view.dispatch(field.value.trim() ? tr.setNodeMarkup(pos, null, { latex, text }) : tr.delete(pos, pos + 1))
  }
  painted.addEventListener('mousedown', (event) => {
    event.preventDefault()
    const pos = getPos()
    if (pos === undefined || event.button) return
    if (event.detail > 1) {
      dom.classList.add('editing')
      field.focus()
    } else {
      view.dispatch(view.state.tr.setSelection(NodeSelection.create(view.state.doc, pos)))
      view.focus()
    }
  })
  field.addEventListener('input', fit)
  field.addEventListener('blur', commit)
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') fill()
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault()
      view.focus()
    }
  })

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type) return false
      node = next
      if (document.activeElement !== field) fill()
      show(decorations)
      return true
    },
    stopEvent: (event) => dom.contains(event.target as globalThis.Node),
    ignoreMutation: () => true,
  }
}
