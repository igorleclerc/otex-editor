import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { isLongTable } from './table-layout'

/** Feuille A4 à 100 %, en pixels, avec des marges de 2,5 cm. */
export const PAGE = { width: 744, height: 1052, margin: 89, gap: 24 }

const CONTENT_HEIGHT = PAGE.height - 2 * PAGE.margin
/** Tolérance pour les arrondis de mesure. */
const EPSILON = 1

export interface Layout {
  pages: number
  page: number
}

interface Break {
  pos: number
  /** Vrai si la coupure tombe entre deux lignes d'un même paragraphe. */
  inline: boolean
  /** Nombre de colonnes, quand la coupure tombe entre deux lignes d'un tableau. */
  columns?: number
}

const key = new PluginKey<DecorationSet>('pagination')

function createSpacer({ inline, columns }: Break) {
  const spacer = document.createElement(columns ? 'tr' : inline ? 'span' : 'div')
  if (columns) spacer.append(Object.assign(document.createElement('td'), { colSpan: columns }))
  spacer.className = 'page-spacer'
  spacer.dataset.inline = String(inline)
  return spacer
}

function spacersFor(doc: Node, breaks: Break[]) {
  return DecorationSet.create(
    doc,
    breaks.map((at, i) =>
      Decoration.widget(at.pos, () => createSpacer(at), {
        side: -1,
        key: `page-${i}-${at.inline}-${at.columns ?? 0}`,
        inline: at.inline,
      }),
    ),
  )
}

/** Remonte au bloc le plus haut qui commence à cette position, pour garder une puce avec son texte. */
function outermostStart(doc: Node, pos: number) {
  let $pos = doc.resolve(pos)
  while ($pos.depth > 0 && $pos.parentOffset === 0) $pos = doc.resolve($pos.before())
  return $pos.pos
}

/** Première position du bloc dont la ligne dépasse `limit`, ou `null`. */
function firstOverflow(view: EditorView, node: Node, pos: number, limit: number) {
  const overflows = (at: number) => view.coordsAtPos(at, 1).bottom > limit + EPSILON
  let low = pos + 1
  let high = pos + 1 + node.content.size
  if (!overflows(high)) return null
  while (low < high) {
    const middle = (low + high) >> 1
    if (overflows(middle)) high = middle
    else low = middle + 1
  }
  return low
}

/** Calcule où couper le document. À appeler quand les espaces entre pages sont masqués. */
function findBreaks(view: EditorView): Break[] {
  const { doc } = view.state
  const breaks: Break[] = []
  let pageTop = view.dom.getBoundingClientRect().top + PAGE.margin
  let forced = false
  /** Premier titre d'une suite de titres : il doit rester avec le texte qui suit. */
  let titles: { pos: number; top: number } | null = null

  const startPage = (pos: number, top: number, inline = false) => {
    breaks.push({ pos: inline ? pos : outermostStart(doc, pos), inline })
    pageTop = top
  }

  doc.descendants((node, pos) => {
    if (node.type.name === 'page_break') {
      forced = true
      titles = null
      return false
    }
    const isFigure = ['figure', 'figure_row', 'table_figure', 'equation'].includes(node.type.name)
    if (!node.isTextblock && !isFigure) return true
    const dom = view.nodeDOM(pos)
    if (!(dom instanceof HTMLElement)) return false
    const { top, bottom } = dom.getBoundingClientRect()
    const isTitle = node.type.name === 'heading'

    if (forced) {
      startPage(pos, top)
      forced = false
    }
    while (bottom > pageTop + CONTENT_HEIGHT + EPSILON) {
      if (isFigure) {
        // Une image ne se coupe pas : elle passe en entière à la page suivante, avec son titre.
        const start = titles && titles.top > pageTop + EPSILON ? titles : { pos, top }
        if (node.type.name === 'table_figure' && isLongTable(node.lastChild!)) {
          // Il suffit que la légende, l'en-tête et une ligne tiennent sur la feuille.
          const second = dom.querySelectorAll('tr')[1]
          if (second.getBoundingClientRect().bottom <= pageTop + CONTENT_HEIGHT + EPSILON) break
        }
        if (start.top <= pageTop + EPSILON) break
        startPage(start.pos, start.top)
        continue
      }
      const overflow = isTitle ? pos + 1 : firstOverflow(view, node, pos, pageTop + CONTENT_HEIGHT)
      if (overflow === null) break
      // Coupe au début du mot : c'est là que le navigateur passe à la ligne.
      const before = node.textBetween(0, overflow - pos - 1, '\n', '\n')
      const wordStart = pos + 1 + before.search(/[^\s-]*$/)
      const isFirstLine = view.coordsAtPos(wordStart, 1).bottom <= view.coordsAtPos(pos + 1, 1).bottom + EPSILON

      if (!isTitle && !isFirstLine) {
        startPage(wordStart, view.coordsAtPos(overflow, 1).top, true)
      } else if (titles && titles.top > pageTop + EPSILON) {
        startPage(titles.pos, titles.top)
      } else if (top > pageTop + EPSILON) {
        startPage(pos, top)
      } else {
        break
      }
    }
    if (node.type.name === 'table_figure') {
      // Un tableau qui dépasse encore de la feuille se coupe entre deux lignes.
      const table = node.lastChild!
      const start = pos + 1 + node.firstChild!.nodeSize
      table.forEach((row, offset) => {
        const at = start + 1 + offset
        const line = view.nodeDOM(at)
        if (!(line instanceof HTMLElement)) return
        const rect = line.getBoundingClientRect()
        if (rect.bottom <= pageTop + CONTENT_HEIGHT + EPSILON || rect.top <= pageTop + EPSILON || offset === 0) return
        breaks.push({ pos: at, inline: false, columns: row.childCount })
        pageTop = rect.top
      })
    }
    titles = isTitle ? (titles ?? { pos, top }) : null
    return false
  })
  return breaks
}

const sameBreaks = (set: DecorationSet, breaks: Break[]) => {
  const current = set.find()
  return (
    current.length === breaks.length &&
    breaks.every(({ pos, inline }) => current.some((deco) => deco.from === pos && deco.spec.inline === inline))
  )
}

/** Donne à chaque espace la hauteur qui amène la suite en haut de la feuille suivante. */
function sizeSpacers(view: EditorView) {
  const origin = view.dom.getBoundingClientRect().top + PAGE.margin
  const measures = [...view.dom.querySelectorAll<HTMLElement>('.page-spacer')].map((spacer) => {
    const { bottom, height } = spacer.getBoundingClientRect()
    const next = spacer.dataset.inline === 'true' ? null : spacer.nextElementSibling
    return { spacer, height, top: next ? next.getBoundingClientRect().top : bottom }
  })
  let shift = 0
  measures.forEach(({ spacer, height, top }, i) => {
    const target = origin + (i + 1) * (PAGE.height + PAGE.gap)
    const next = Math.max(0, height + target - top - shift)
    shift += next - height
    spacer.style.height = `${next}px`
  })
}

/**
 * Présente le document en feuilles, comme un traitement de texte. Les coupures automatiques
 * sont une estimation : les coupures définitives seront celles du PDF.
 */
export function pagination(onLayout: (layout: Layout) => void) {
  /** Une modification a demandé à voir le curseur, que la pagination peut encore déplacer. */
  let follow = false
  return new Plugin<DecorationSet>({
    key,
    state: {
      init: () => DecorationSet.empty,
      apply: (tr, set) => {
        if (tr.docChanged && tr.scrolledIntoView) follow = true
        const breaks: Break[] | undefined = tr.getMeta(key)
        return breaks ? spacersFor(tr.doc, breaks) : set.map(tr.mapping, tr.doc)
      },
    },
    props: {
      decorations: (state) => key.getState(state),
    },
    view: (view) => {
      let frame = 0
      let stale = true
      let last: Layout | null = null

      const paginate = () => {
        const scroller = view.dom.closest('main')
        const scrollTop = scroller?.scrollTop ?? 0
        view.dom.parentElement?.classList.add('measuring')
        const breaks = findBreaks(view)
        view.dom.parentElement?.classList.remove('measuring')
        if (!sameBreaks(key.getState(view.state)!, breaks)) {
          view.dispatch(view.state.tr.setMeta(key, breaks).setMeta('addToHistory', false))
        }
        sizeSpacers(view)
        if (scroller) scroller.scrollTop = scrollTop
        if (follow) view.dispatch(view.state.tr.scrollIntoView().setMeta('addToHistory', false))
        follow = false
      }

      const run = () => {
        frame = 0
        // Une touche morte (^, ¨) ou un IME est en cours : on attend la fin de la saisie.
        if (view.composing) return
        if (stale) {
          stale = false
          paginate()
        }
        const pages = key.getState(view.state)!.find().length + 1
        const y = view.coordsAtPos(view.state.selection.head, 1).top - view.dom.getBoundingClientRect().top
        const page = Math.min(pages, Math.max(1, Math.floor(y / (PAGE.height + PAGE.gap)) + 1))
        if (pages !== last?.pages || page !== last.page) onLayout((last = { pages, page }))
      }
      const schedule = () => {
        frame ||= requestAnimationFrame(run)
      }
      const refresh = () => {
        stale = true
        schedule()
      }

      // Une police qui finit de se charger change la hauteur des lignes.
      document.fonts.addEventListener('loadingdone', refresh)
      view.dom.addEventListener('compositionend', refresh)
      schedule()
      return {
        update: (_, previous) => {
          if (previous.doc !== view.state.doc) stale = true
          schedule()
        },
        destroy: () => {
          cancelAnimationFrame(frame)
          document.fonts.removeEventListener('loadingdone', refresh)
          view.dom.removeEventListener('compositionend', refresh)
        },
      }
    },
  })
}
