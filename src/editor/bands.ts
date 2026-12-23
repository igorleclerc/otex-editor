import type { Node } from 'prosemirror-model'
import type { Language } from '../i18n/translate'
import { getOutline } from './outline'
import type { PageLayout } from './page-layout'
import type { Sheet } from './sheet'

/** Ce qu'une place de l'en-tête ou du pied de page peut montrer. */
export const SLOTS = {
  none: 'Rien',
  title: 'Titre du document',
  chapter: 'Titre du chapitre',
  page: 'Numéro de page',
  pages: 'Page et total',
  text: 'Texte libre',
} as const
export type SlotKind = keyof typeof SLOTS

export interface Slot {
  show: SlotKind
  /** Pour un texte libre. */
  text?: string
}

/** À gauche, au centre et à droite. */
export type Band = [Slot, Slot, Slot]

/** L'en-tête et le pied de page du document. */
export interface Bands {
  header: Band
  footer: Band
  /** Un filet sous l'en-tête. */
  rule: boolean
}

const NONE: Slot = { show: 'none' }
export const EMPTY_BAND: Band = [NONE, NONE, NONE]
export const PAGE_NUMBER_BAND: Band = [NONE, { show: 'page' }, NONE]
export const DEFAULT_BANDS: Bands = { header: EMPTY_BAND, footer: PAGE_NUMBER_BAND, rule: false }

/** Taille du texte par rapport à celle du document. */
export const BAND_SCALE = 0.9

/** Distance de la ligne d'écriture au texte de la page, en pixels. Une petite marge les rapproche. */
export const bandPlaces = ({ margin, top, bottom }: Sheet, layout: PageLayout | null = null) =>
  layout
    ? { header: top - layout.bands.header, footer: bottom - layout.bands.footer }
    : { header: Math.min(26, margin * 0.5), footer: Math.min(37.5, margin * 0.6) }
/** Distance du filet sous la ligne d'écriture de l'en-tête. */
export const RULE_DROP = 8

function checkBand(value: unknown) {
  const isSlot = (slot: unknown) => {
    const { show, text } = (slot ?? {}) as Partial<Slot>
    return typeof show === 'string' && Object.hasOwn(SLOTS, show) && (text === undefined || typeof text === 'string')
  }
  if (!Array.isArray(value) || value.length !== 3 || !value.every(isSlot)) throw new RangeError('En-tête incorrect')
}

export function checkBands(value: unknown) {
  const { header, footer, rule } = (value ?? {}) as Partial<Bands>
  checkBand(header)
  checkBand(footer)
  if (typeof rule !== 'boolean') throw new RangeError('En-tête incorrect')
}

/** Retire les textes libres vides et les espaces inutiles. */
export function cleanBands({ header, footer, rule }: Bands): Bands {
  const clean = (band: Band) =>
    band.map(({ show, text = '' }): Slot => {
      if (show !== 'text') return { show }
      const line = text.replace(/\s+/g, ' ').trim()
      return line ? { show, text: line } : NONE
    }) as Band
  return { header: clean(header), footer: clean(footer), rule }
}

const isNumber = ({ show }: Slot) => show === 'page' || show === 'pages'
export const hasPageNumbers = ({ header, footer }: Bands) => [...header, ...footer].some(isNumber)

/** Retire les numéros de page, ou les remet en bas au centre. */
export function togglePageNumbers(bands: Bands): Bands {
  const without = (band: Band) => band.map((slot) => (isNumber(slot) ? NONE : slot)) as Band
  if (hasPageNumbers(bands)) return { ...bands, header: without(bands.header), footer: without(bands.footer) }
  const [left, , right] = bands.footer
  return { ...bands, footer: [left, { show: 'page' }, right] }
}

export const isEmptyBand = (band: Band) => band.every(({ show }) => show === 'none')

/** Part de la largeur du texte qu'une place peut occuper sans toucher ses voisines. */
export function slotShare(band: Band): number {
  const used = band.filter(({ show }) => show !== 'none').length
  return used <= 1 ? 1 : band[1].show === 'none' ? 0.48 : 0.32
}

/**
 * Coupe un titre trop long pour sa place. Le compte se fait en signes, pour que l'écran et le PDF
 * coupent au même endroit.
 */
export function fitTitle(title: string, share: number, textWidth: number, fontSize: number): string {
  const text = title.replace(/\s+/g, ' ').trim()
  const room = Math.max(8, Math.floor((textWidth * share) / (fontSize * 0.5)))
  return text.length > room ? `${text.slice(0, room - 1).trimEnd()}…` : text
}

export interface BandValues {
  title: string
  /** Le dernier chapitre commencé sur cette page ou avant elle. */
  chapter: string
  /** Tels qu'ils s'écrivent. */
  page: number | string
  pages: number | string
}

/** Le texte d'une place, à l'écran. */
export function slotText({ show, text = '' }: Slot, values: BandValues, language: Language): string {
  switch (show) {
    case 'none':
      return ''
    case 'title':
      return values.title
    case 'chapter':
      return values.chapter
    case 'page':
      return String(values.page)
    case 'pages':
      return `Page ${values.page} ${language === 'fr' ? 'sur' : 'of'} ${values.pages}`
    case 'text':
      return text
  }
}

export interface ChapterStart {
  title: string
  page: number
}

/** La page où commence chaque chapitre. */
export const chapterStarts = (doc: Node, pageOf: (pos: number) => number): ChapterStart[] =>
  getOutline(doc)
    .filter(({ level }) => level === 1)
    .map(({ title, pos }) => ({ title, page: pageOf(pos) }))
