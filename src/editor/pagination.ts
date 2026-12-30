import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import { describe, targetsById, withWord } from './targets'
import { isFullPage, partsOf, previewsChanged } from './latex-preview'
import { changeBetween, isOnlyText, type Change } from './doc-change'
import { FarBlocks } from './far-blocks'
import { listEntries } from './outline'
import { createSpacer } from './page-spacer'
import { layoutOf, type PageLayout } from './page-layout'
import { pageNames } from './page-names'
import { referencesKey } from './references'
import { sheetOf, sheetTop } from './sheet'
import { isLongTable } from './table-layout'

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
  /** Rang de la ligne qui passe à la page suivante, quand la coupure tombe dans une liste automatique. */
  entry?: number
  /** L'élément qui dépassait. Les espaces qui le précèdent ne comptent plus dans la nouvelle page. */
  after?: number
}

/** Ce qui reste valable de la dernière mise en page. */
interface Known {
  breaks: Break[]
  change: Change
}

const key = new PluginKey<DecorationSet>('pagination')

/** Une mise en page plus longue se sentirait dans la frappe, en millisecondes. */
const SMOOTH = 25
const LONGEST_WAIT = 600

function spacersFor(doc: Node, breaks: Break[]) {
  return DecorationSet.create(
    doc,
    breaks.map(({ entry, pos, inline, columns }, i) => {
      const at = { pos, inline, columns }
      // Une liste automatique place elle-même ses espaces : son contenu n'est pas dans le document.
      return entry === undefined
        ? Decoration.widget(at.pos, () => createSpacer(at), {
            side: -1,
            key: `page-${i}-${at.inline}-${at.columns ?? 0}`,
            inline: at.inline,
          })
        : Decoration.node(at.pos, at.pos + doc.nodeAt(at.pos)!.nodeSize, {}, { inline: false, entry })
    }),
  )
}

const starts = new WeakMap<DecorationSet, number[]>()

/** Le début de chaque page, sauf la première, dans l'ordre. */
function pageStarts(state: EditorState): number[] {
  const set = key.getState(state)!
  let found = starts.get(set)
  if (!found) starts.set(set, (found = set.find().map(({ from }) => from).sort((a, b) => a - b)))
  return found
}

/** Le nombre de pages qui commencent avant cette position, ou à cet endroit. */
function startsUpTo(positions: readonly number[], pos: number): number {
  let [low, high] = [0, positions.length]
  while (low < high) {
    const middle = (low + high) >> 1
    if (positions[middle] <= pos) low = middle + 1
    else high = middle
  }
  return low
}

const isPartStart = (node: Node | null) => node?.type.name === 'part_edge' && node.attrs.isStart

/** Remonte au bloc le plus haut qui commence à cette position, pour garder une puce avec son texte. */
function outermostStart(doc: Node, pos: number) {
  let $pos = doc.resolve(pos)
  while ($pos.depth > 0 && $pos.parentOffset === 0) $pos = doc.resolve($pos.before())
  // Le nom d'un fichier accompagne son premier paragraphe.
  while (isPartStart($pos.nodeBefore)) $pos = doc.resolve($pos.pos - $pos.nodeBefore!.nodeSize)
  return $pos.pos
}

/** Le texte du bloc, avec un signe pour chaque position : les éléments qui n'en sont pas comptent aussi. */
const flatText = (node: Node) =>
  node.children
    .map((child) => child.text ?? (child.type.name === 'footnote' ? '\ufffc'.repeat(child.nodeSize) : '\n'))
    .join('')

/** Coordonnées d'une position dans la phrase. Le texte d'une note, lui, est en bas de la feuille : on prend son appel. */
function lineAt(view: EditorView, pos: number) {
  const { parent, depth } = view.state.doc.resolve(pos)
  return view.coordsAtPos(parent.type.name === 'footnote' ? view.state.doc.resolve(pos).before(depth) : pos, 1)
}

/** Première position de la ligne qui dépasse la limite, ou `null`. `limitAt` donne la limite selon les notes déjà appelées. */
function firstOverflow(view: EditorView, node: Node, pos: number, limitAt: (pos: number) => number) {
  const first = (matches: (at: number) => boolean) => {
    let low = pos + 1
    let high = pos + 1 + node.content.size
    if (!matches(high)) return null
    while (low < high) {
      const middle = (low + high) >> 1
      if (matches(middle)) high = middle
      else low = middle + 1
    }
    return low
  }
  const overflow = first((at) => lineAt(view, at).bottom > limitAt(at) + EPSILON)
  if (overflow === null) return null
  // Une note appelée au milieu d'une ligne fait passer toute la ligne.
  const { bottom } = lineAt(view, overflow)
  return first((at) => lineAt(view, at).bottom > bottom - EPSILON)
}

/** Début de la ligne qui contient cette position. */
function lineStart(view: EditorView, pos: number, start: number) {
  const { bottom } = lineAt(view, pos)
  let low = start
  let high = pos
  while (low < high) {
    const middle = (low + high) >> 1
    if (lineAt(view, middle).bottom > bottom - EPSILON) high = middle
    else low = middle + 1
  }
  return low
}

/** Ce que coûte à LaTeX une page trop courte de `missing`, si ses espaces peuvent s'étirer de `stretch`. */
function costOf(missing: number, stretch: number, penalty: number) {
  if (penalty >= 10000) return Infinity
  const badness = missing <= 0 ? 0 : Math.min(10000, 100 * (missing / Math.max(stretch, 0.01)) ** 3)
  return badness >= 10000 ? 100000 : badness + penalty
}

/** L'attrait d'une coupure juste avant un titre. */
const TITLE_BONUS = 300

interface Note {
  pos: number
  body: HTMLElement
  height: number
}

/** Place occupée au-dessus des notes d'une page, avec leur filet. */
const NOTES_GAP = 16
/** Espace entre deux notes. */
const NOTE_SPACING = 3

function findNotes(view: EditorView): Note[] {
  const notes: Note[] = []
  view.state.doc.descendants((node, pos) => {
    if (node.type.name !== 'footnote' && !node.type.name.startsWith('latex_')) return
    for (const body of (view.nodeDOM(pos) as HTMLElement).querySelectorAll<HTMLElement>('.footnote-body')) {
      notes.push({ pos, body, height: body.offsetHeight })
    }
    return false
  })
  return notes
}

const gapOf = (layout: PageLayout | null) => layout?.note.gap ?? NOTES_GAP

const heightOf = (notes: Note[], layout: PageLayout | null) =>
  notes.length ? notes.reduce((sum, note) => sum + note.height + (layout ? 0 : NOTE_SPACING), gapOf(layout)) : 0

/** Empile les notes en bas de la feuille où se trouve leur appel. */
function placeNotes(view: EditorView) {
  const starts = pageStarts(view.state)
  const before = pagesBefore(view.state.doc)
  const sheet = sheetOf(view.state.doc.attrs)
  const layout = layoutOf(view.state.doc.attrs)
  const pages: Note[][] = []
  for (const note of findNotes(view)) (pages[startsUpTo(starts, note.pos) + before] ??= []).push(note)
  pages.forEach((notes, page) => {
    let top = sheetTop(sheet, page) + sheet.top + sheet.room - heightOf(notes, layout) + gapOf(layout)
    notes.forEach(({ body, height }, i) => {
      body.style.top = `${top}px`
      body.classList.toggle('first', i === 0)
      top += height + (layout ? 0 : NOTE_SPACING)
    })
  })
}

/** Nombre de feuilles avant le texte : la page de garde. */
export const pagesBefore = (doc: Node) => (doc.attrs.titlePage ? 1 : 0)

/** Haut du texte de la première feuille qui en contient, à l'écran. */
function textTop(view: EditorView) {
  const { doc } = view.state
  const sheet = sheetOf(doc.attrs)
  return view.dom.getBoundingClientRect().top + sheet.top + sheetTop(sheet, pagesBefore(doc))
}

/** La page où commence l'élément placé à `pos`. */
export function pageAt(state: EditorState, pos: number): number {
  return startsUpTo(pageStarts(state), pos) + 1 + pagesBefore(state.doc)
}

/**
 * Écrit les numéros de page dans les renvois, la table des matières et les listes.
 * Renvoie `true` si un renvoi a changé : ses lignes peuvent alors se couper ailleurs.
 */
function writePageNumbers(view: EditorView): boolean {
  const { doc } = view.state
  let changed = false
  const names = pageNames(doc, (pos) => pageAt(view.state, pos), pageStarts(view.state).length + 1 + pagesBefore(doc))
  const nameAt = (pos: number) => names[pageAt(view.state, pos) - 1].label
  if (view.dom.querySelector('.page-reference')) {
    const targets = targetsById(doc)
    doc.descendants((node, pos) => {
      if (node.type.name !== 'cross_reference') return
      const target = targets.get(node.attrs.target)
      const shown = describe(target, node.attrs.form)
      const dom = view.nodeDOM(pos)
      if (shown?.shows !== 'page' || !dom) return
      const text = withWord(shown.word, nameAt(target!.pos))
      if (dom.textContent === text) return
      dom.textContent = text
      changed = true
    })
  }
  const inLatex = view.dom.querySelectorAll<HTMLElement>('[data-page-of]')
  if (inLatex.length) {
    const targets = targetsById(doc)
    for (const dom of inLatex) {
      const target = targets.get(dom.dataset.pageOf!)
      const text = target ? nameAt(target.pos) : '?'
      changed ||= dom.textContent !== text
      dom.textContent = text
    }
  }
  doc.forEach((node, pos) => {
    if (node.type.name !== 'contents') return
    const cells = (view.nodeDOM(pos) as HTMLElement).querySelectorAll('.page')
    listEntries(doc, node.attrs.kind, node.attrs.depth).forEach((entry, i) => {
      const name = nameAt(entry.pos)
      if (cells[i].textContent !== name) cells[i].textContent = name
    })
  })
  return changed
}

/** Un bloc LaTeX plus haut qu'une page se coupe entre deux de ses paragraphes ou de ses lignes de tableau. */
function longParts(dom: HTMLElement, textHeight: number): HTMLElement[] | null {
  if (!dom.classList.contains('drawn') || dom.offsetHeight <= textHeight + EPSILON) return null
  const parts = partsOf(dom)
  return parts.length > 1 ? parts : null
}

/** Les éléments dont le haut est celui de la page qu'ils commencent. */
const SIMPLE = new Set(['paragraph', 'heading', 'figure', 'figure_row', 'table_figure', 'equation'])

/** Combien de coupures un changement ne peut pas déplacer : toutes, sauf la dernière avant lui. */
function countKept(doc: Node, { breaks, change }: Known): number {
  let count = breaks.findIndex(({ pos }) => pos > change.from)
  if (count < 0) count = breaks.length
  while (--count > 0) {
    const { pos, inline, entry, columns } = breaks[count - 1]
    const isSimple = !inline && entry === undefined && !columns && doc.resolve(pos).depth === 0
    if (isSimple && SIMPLE.has(doc.nodeAt(pos)!.type.name)) return count
  }
  return 0
}

/**
 * Calcule où couper le document. À appeler quand les espaces entre pages sont masqués.
 * `known` évite de tout recalculer : on reprend une page avant le changement, jusqu'à retrouver une coupure connue.
 */
export function findBreaks(view: EditorView, far: FarBlocks, known: Known | null): Break[] {
  const { doc } = view.state
  const { textHeight, room } = sheetOf(doc.attrs)
  const layout = layoutOf(doc.attrs)
  const breaks = known ? known.breaks.slice(0, countKept(doc, known)) : []
  const resumed = breaks.at(-1)
  let pageTop = resumed ? (view.nodeDOM(resumed.pos) as HTMLElement).getBoundingClientRect().top : textTop(view)
  let pageStart = resumed?.pos ?? 0
  const shift = known ? known.change.newTo - known.change.oldTo : 0
  const byPos = new Map(known?.breaks.map((at, index) => [at.pos + shift, index]))
  /** Les coupures suivantes sont déjà connues. */
  let isDone = false
  const notes = findNotes(view)
  /** Bas de la zone de texte, si la page va de son début jusqu'à cette position. */
  const limitAt = (pos: number) => {
    const called = notes.filter((note) => note.pos >= pageStart && note.pos < pos)
    return pageTop + room - heightOf(called, layout) + shrink + (called.length && layout ? layout.note.shrink : 0)
  }
  let forced = false
  /** De combien les espaces de la page peuvent s'étirer, et se resserrer. */
  let stretch = 0
  let shrink = 0
  /** Premier titre d'une suite de titres : il doit rester avec le texte qui suit. */
  let titles: { pos: number; top: number } | null = null

  const startPage = (pos: number, top: number, inline = false, after?: number) => {
    pageStart = inline ? pos : outermostStart(doc, pos)
    breaks.push({ pos: pageStart, inline, after })
    pageTop = top
    stretch = 0
    shrink = 0
    const index = known && pageStart >= known.change.newTo ? byPos.get(pageStart) : undefined
    if (index === undefined) return
    const same = known!.breaks[index]
    if (same.inline !== inline || same.entry !== undefined || same.columns || (same.after === undefined ? undefined : same.after + shift) !== after) return
    for (const next of known!.breaks.slice(index + 1)) {
      breaks.push({ ...next, pos: next.pos + shift, after: next.after === undefined ? undefined : next.after + shift })
    }
    isDone = true
  }

  doc.descendants((node, pos) => {
    if (isDone || (resumed && pos + node.nodeSize <= resumed.pos)) return false
    if (node.type.name === 'part_edge') {
      if (node.attrs.isInclude && (view.nodeDOM(pos) as HTMLElement).getBoundingClientRect().top > pageTop + EPSILON) {
        forced = true
        titles = null
      }
      return false
    }
    if (node.type.name === 'page_break') {
      forced = true
      titles = null
      return false
    }
    const parts = node.type.name === 'latex_block' ? longParts(view.nodeDOM(pos) as HTMLElement, textHeight) : null
    if (node.type.name === 'bibliography' || node.type.name === 'contents' || parts) {
      // Dans un rapport ou un livre, leur titre est celui d'un chapitre.
      if (!parts && node.attrs.title && layout?.headings[0].number && doc.attrs.hasChapters) forced ||= (view.nodeDOM(pos) as HTMLElement).getBoundingClientRect().top > pageTop + EPSILON
      const children = parts ?? (view.nodeDOM(pos) as HTMLElement).children
      let entry = 0
      for (const child of children) {
        if (isDone) return false
        if (child.classList.contains('page-spacer')) continue
        const { top, bottom } = child.getBoundingClientRect()
        const start = !entry && titles ? titles : { pos, top }
        const overflows = bottom > limitAt(pos) + EPSILON && start.top > pageTop + EPSILON
        if (forced || overflows) {
          if (entry) {
            breaks.push({ pos, inline: false, entry })
            pageTop = top
            pageStart = pos
          } else startPage(forced ? pos : start.pos, forced ? top : start.top)
          forced = false
        }
        entry++
      }
      titles = null
      return false
    }
    const isFigure = ['figure', 'figure_row', 'table_figure', 'equation'].includes(node.type.name)
    if (!node.isTextblock && !isFigure) return true
    const dom = view.nodeDOM(pos)
    if (!(dom instanceof HTMLElement)) return false
    const { top, bottom } = dom.getBoundingClientRect()
    const isTitle = node.type.name === 'heading'
    const isWhole = isFigure || dom.classList.contains('drawn')

    if (forced) {
      startPage(pos, top)
      forced = false
      if (isDone) return false
    }
    // Un chapitre commence toujours une page.
    if (layout?.headings[0].number && isTitle && node.attrs.level === 1 && doc.attrs.hasChapters && top > pageTop + EPSILON) startPage(pos, top)
    if (isDone) return false
    if (layout) {
      stretch += layout.parStretch + (isTitle ? layout.text.size * 0.45 : 0)
      shrink += isTitle ? layout.text.size * 0.09 : 0
      if (['figure', 'figure_row', 'table_figure'].includes(node.type.name) || dom.querySelector('.float')) shrink += 2 * layout.float.shrink
    }
    if (resumed?.after === pos) stretch = shrink = 0
    const end = pos + node.nodeSize
    while (!isDone && bottom > limitAt(end) + EPSILON) {
      far.show(pos)
      if (isWhole) {
        // Une image ne se coupe pas : elle passe en entière à la page suivante, avec son titre.
        const start = titles && titles.top > pageTop + EPSILON ? titles : { pos, top }
        if (node.type.name === 'table_figure' && isLongTable(node.lastChild!)) {
          // Il suffit que la légende, l'en-tête et une ligne tiennent sur la feuille.
          const second = dom.querySelectorAll('tr')[1]
          if (second.getBoundingClientRect().bottom <= limitAt(pos) + EPSILON) break
        }
        if (start.top <= pageTop + EPSILON) break
        startPage(start.pos, start.top, false, pos)
        continue
      }
      const overflow = isTitle ? pos + 1 : firstOverflow(view, node, pos, limitAt)
      if (overflow === null) break
      // Coupe au début du mot : c'est là que le navigateur passe à la ligne.
      const before = flatText(node).slice(0, overflow - pos - 1)
      const wordStart = pos + 1 + before.search(/[^\s-]*$/)
      const isFirstLine = lineAt(view, wordStart).bottom <= lineAt(view, pos + 1).bottom + EPSILON
      // Une note plus haute que la place restante ne tiendra pas mieux sur la page suivante.
      if (wordStart <= pageStart) break

      if (!isTitle && !isFirstLine && layout) {
        // LaTeX évite de laisser une ligne seule, s'il peut étirer un peu la page.
        const { line } = layout.text
        const limit = limitAt(wordStart)
        const first = lineAt(view, pos + 1).top
        const kept = Math.round((lineAt(view, overflow).top - first) / line)
        const total = Math.round((bottom - top) / line)
        const penaltyOf = (lines: number) => (lines === 1 ? (titles ? 10000 : layout.club) : 0) + (total - lines === 1 ? layout.widow : 0)
        const missing = limit - (first + kept * line)
        const before = titles && titles.top > pageTop + EPSILON ? titles : { pos, top }
        const choices = [
          { cost: costOf(missing, stretch, penaltyOf(kept)), go: () => startPage(wordStart, lineAt(view, overflow).top, true, pos) },
          ...(kept > 1 && first + (kept - 1) * line > pageTop + EPSILON
            ? [{
                cost: costOf(missing + line, stretch, penaltyOf(kept - 1)),
                go: () => {
                  const at = lineStart(view, wordStart - 1, pos + 1)
                  startPage(at, lineAt(view, at).top, true, pos)
                },
              }]
            : []),
          ...(before.top > pageTop + EPSILON
            ? [{ cost: costOf(limit - before.top + layout.parSkip, stretch, titles ? -TITLE_BONUS : 0), go: () => startPage(before.pos, before.top, false, pos) }]
            : []),
        ]
        choices.reduce((best, choice) => (choice.cost < best.cost ? choice : best)).go()
      } else if (!isTitle && !isFirstLine) {
        startPage(wordStart, lineAt(view, overflow).top, true, pos)
      } else if (titles && titles.top > pageTop + EPSILON) {
        startPage(titles.pos, titles.top, false, pos)
      } else if (top > pageTop + EPSILON) {
        startPage(pos, top, false, pos)
      } else {
        break
      }
    }
    if (isDone) return false
    if (node.type.name === 'table_figure' && bottom > limitAt(pos) + EPSILON) {
      // Un tableau qui dépasse encore de la feuille se coupe entre deux lignes.
      const table = node.lastChild!
      const start = pos + 1 + node.firstChild!.nodeSize
      table.forEach((row, offset) => {
        const at = start + 1 + offset
        const line = view.nodeDOM(at)
        if (!(line instanceof HTMLElement)) return
        const rect = line.getBoundingClientRect()
        if (rect.bottom <= limitAt(at) + EPSILON || rect.top <= pageTop + EPSILON || offset === 0) return
        breaks.push({ pos: at, inline: false, columns: row.childCount })
        pageTop = rect.top
        pageStart = at
      })
    }
    titles = isTitle ? (titles ?? { pos, top }) : null
    if (isFullPage(node)) forced = true
    return false
  })
  return breaks
}

const idOf = ({ inline, entry }: Pick<Break, 'inline' | 'entry'>, pos: number) => `${pos} ${inline} ${entry}`

function sameBreaks(set: DecorationSet, breaks: Break[]): boolean {
  const current = new Set(set.find().map((deco) => idOf(deco.spec, deco.from)))
  return current.size === breaks.length && breaks.every((at) => current.has(idOf(at, at.pos)))
}

/** Donne à chaque espace la hauteur qui amène la suite en haut de la feuille suivante. */
function sizeSpacers(view: EditorView) {
  const origin = textTop(view)
  const sheet = sheetOf(view.state.doc.attrs)
  const measures = [...view.dom.querySelectorAll<HTMLElement>('.page-spacer')].map((spacer) => {
    const { bottom, height } = spacer.getBoundingClientRect()
    let next = spacer.dataset.inline === 'true' ? null : spacer.nextElementSibling
    while (next?.classList.contains('part-edge')) next = next.nextElementSibling
    return { spacer, height, top: next ? next.getBoundingClientRect().top : bottom }
  })
  let shift = 0
  measures.forEach(({ spacer, height, top }, i) => {
    const target = origin + sheetTop(sheet, i + 1)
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
      let timer: ReturnType<typeof setTimeout> | undefined
      let stale = true
      /** Le temps que prend la mise en page de ce document, en millisecondes. */
      let cost = 0
      let last: Layout | null = null
      const far = new FarBlocks(view)
      /** La dernière mise en page, ou `null` si quelque chose a changé ailleurs que dans le texte. */
      let known: { doc: Node; breaks: Break[] } | null = null

      /** Lit et place les éléments à 100 %, quel que soit le grossissement choisi. */
      const unscaled = (measure: () => void) => {
        const page = view.dom.closest('.document')
        page?.classList.add('unscaled')
        measure()
        page?.classList.remove('unscaled')
      }

      const paginate = () => {
        const scroller = view.dom.closest('main')
        const scrollTop = scroller?.scrollTop ?? 0
        // Un second passage suffit : au-delà, un renvoi en limite de page pourrait hésiter sans fin.
        unscaled(() => {
          for (let pass = 0; pass < 2; pass++) {
            const { doc } = view.state
            const change = known?.doc.attrs === doc.attrs ? changeBetween(known.doc, doc) : null
            const reused = change && isOnlyText(change) ? { breaks: known!.breaks, change } : null
            if (!reused) far.showAll()
            view.dom.parentElement?.classList.add('measuring')
            const breaks = findBreaks(view, far, reused)
            view.dom.parentElement?.classList.remove('measuring')
            if (!sameBreaks(key.getState(view.state)!, breaks)) {
              view.dispatch(view.state.tr.setMeta(key, breaks).setMeta('addToHistory', false))
            }
            sizeSpacers(view)
            placeNotes(view)
            known = { doc, breaks }
            if (!writePageNumbers(view)) break
            known = null
          }
          far.settle()
        })
        if (scroller) scroller.scrollTop = scrollTop
        if (follow) view.dispatch(view.state.tr.scrollIntoView().setMeta('addToHistory', false))
        follow = false
      }

      const run = () => {
        frame = 0
        // Une touche morte (^, ¨) ou un IME est en cours : on attend la fin de la saisie.
        if (view.composing) return
        if (stale && !timer) {
          stale = false
          const start = performance.now()
          paginate()
          cost = performance.now() - start
        }
        const pages = pageStarts(view.state).length + 1 + pagesBefore(view.state.doc)
        const { top, width } = view.dom.getBoundingClientRect()
        const y = ((view.coordsAtPos(view.state.selection.head, 1).top - top) * view.dom.offsetWidth) / (width || 1)
        const page = Math.min(pages, Math.max(1, Math.floor(y / sheetTop(sheetOf(view.state.doc.attrs), 1)) + 1))
        if (pages !== last?.pages || page !== last.page) onLayout((last = { pages, page }))
      }
      const schedule = () => {
        frame ||= requestAnimationFrame(run)
      }
      /** Dans un long document, la mise en page attend une pause dans la frappe : elle retiendrait chaque lettre. */
      const postpone = () => {
        clearTimeout(timer)
        timer = setTimeout(() => {
          timer = undefined
          schedule()
        }, Math.min(cost * 3, LONGEST_WAIT))
      }
      const refreshText = () => {
        stale = true
        schedule()
      }
      const refresh = () => {
        known = null
        stale = true
        schedule()
      }

      /** L'image d'un passage LaTeX ne donne sa hauteur qu'une fois chargée. */
      const onLoad = ({ target }: Event) => {
        if ((target as Element).closest('.latex-block, .latex-inline')) known = null
      }

      let scrolling = 0
      const main = view.dom.closest('main')
      const onScroll = () => {
        scrolling ||= requestAnimationFrame(() => {
          scrolling = 0
          far.settle()
        })
      }
      main?.addEventListener('scroll', onScroll, { passive: true })

      // Une police qui finit de se charger change la hauteur des lignes.
      document.fonts.addEventListener('loadingdone', refresh)
      view.dom.addEventListener('compositionend', refreshText)
      view.dom.addEventListener('load', onLoad, true)
      schedule()
      return {
        update: (_, previous) => {
          if (previous.doc !== view.state.doc) {
            stale = true
            const { from, newTo } = changeBetween(previous.doc, view.state.doc)
            far.show(from, newTo)
          }
          // L'écran va suivre le curseur, dont la place doit être connue.
          far.show(view.state.selection.head)
          // Le texte des citations arrive après coup et change la longueur des lignes.
          if (referencesKey.getState(previous)?.references !== referencesKey.getState(view.state)?.references) {
            known = null
            stale = true
          }
          if (previewsChanged(previous, view.state)) {
            known = null
            stale = true
          }
          const { doc } = view.state
          // Un autre document, ou la mise en page que LaTeX vient de mesurer : rien n'est à sa place.
          const isOther = previous.doc.firstChild !== doc.firstChild && previous.doc.lastChild !== doc.lastChild
          if (isOther || previous.doc.attrs.layout !== doc.attrs.layout) {
            clearTimeout(timer)
            timer = undefined
          } else if (cost > SMOOTH && previous.doc !== doc) postpone()
          schedule()
        },
        destroy: () => {
          clearTimeout(timer)
          cancelAnimationFrame(frame)
          document.fonts.removeEventListener('loadingdone', refresh)
          view.dom.removeEventListener('compositionend', refreshText)
          view.dom.removeEventListener('load', onLoad, true)
          main?.removeEventListener('scroll', onScroll)
          cancelAnimationFrame(scrolling)
        },
      }
    },
  })
}
