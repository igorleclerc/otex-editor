import { above, layoutOf, type PageLayout } from './page-layout'
import { PX_PER_MM } from './typography'


export const FORMATS = {
  a4: { label: 'A4', width: 210, height: 297 },
  a5: { label: 'A5', width: 148, height: 210 },
  letter: { label: 'Lettre US', width: 215.9, height: 279.4 },
} as const
export type SheetFormat = keyof typeof FORMATS

export const MARGINS = {
  normal: { label: 'Normales', size: 25, small: 20 },
  narrow: { label: 'Étroites', size: 15, small: 12 },
  wide: { label: 'Larges', size: 35, small: 28 },
} as const
export type SheetMargins = keyof typeof MARGINS

export const ORIENTATIONS = { portrait: 'Portrait', landscape: 'Paysage' } as const
export type Orientation = keyof typeof ORIENTATIONS

/** Les réglages de la feuille, dans les attributs du document. */
export interface SheetSettings {
  format: SheetFormat
  margins: SheetMargins
  orientation: Orientation
}

export const DEFAULT_SHEET: SheetSettings = { format: 'a4', margins: 'normal', orientation: 'portrait' }

export function checkSheet(value: unknown) {
  const { format, margins, orientation } = (value ?? {}) as Record<string, string>
  if (!Object.hasOwn(FORMATS, format) || !Object.hasOwn(MARGINS, margins) || !Object.hasOwn(ORIENTATIONS, orientation)) {
    throw new RangeError('Feuille inconnue')
  }
}

/** Une feuille à 100 %, en pixels. */
export interface Sheet {
  width: number
  height: number
  margin: number
  /** Les quatre marges. Seul un fichier `.tex` écrit ailleurs peut en avoir de différentes. */
  top: number
  right: number
  bottom: number
  left: number
  /** Dimensions de la zone de texte. */
  textWidth: number
  textHeight: number
  /** Hauteur que les lignes peuvent remplir : la dernière peut dépasser un peu de la zone de texte, comme dans LaTeX. */
  room: number
  /** Les mêmes mesures en millimètres, pour LaTeX. */
  mm: { width: number; height: number; margin: number }
}

/** Espace entre deux feuilles à l'écran. */
export const SHEET_GAP = 24

const toPx = (mm: number) => Math.round(mm * PX_PER_MM)

function measure({ format, margins, orientation }: SheetSettings): Sheet {
  const { width: short, height: long } = FORMATS[format]
  const [wide, high] = orientation === 'landscape' ? [long, short] : [short, long]
  // Les marges d'une petite feuille sont plus petites.
  const side = MARGINS[margins][format === 'a5' ? 'small' : 'size']
  const [width, height, margin] = [toPx(wide), toPx(high), toPx(side)]
  return {
    width,
    height,
    margin,
    top: margin,
    right: margin,
    bottom: margin,
    left: margin,
    textWidth: width - 2 * margin,
    textHeight: height - 2 * margin,
    room: height - 2 * margin,
    mm: { width: wide, height: high, margin: side },
  }
}

/** La feuille d'un fichier `.tex` : la première ligne d'écriture tombe à la même hauteur que dans le PDF. */
function measureLayout({ width, height, left, firstLine, textWidth, textHeight, topSkip, text, face }: PageLayout): Sheet {
  const top = firstLine - above(text, face)
  const room = textHeight - topSkip + text.line
  const mm = (pixels: number) => pixels / PX_PER_MM
  return {
    width,
    height,
    margin: left,
    top,
    right: width - left - textWidth,
    bottom: height - top - room,
    left,
    textWidth,
    textHeight,
    room,
    mm: { width: mm(width), height: mm(height), margin: mm(left) },
  }
}

const known = new WeakMap<SheetSettings | PageLayout, Sheet>()

/** La feuille d'un document, d'après ses attributs. */
export function sheetOf(attrs: { [name: string]: unknown }): Sheet {
  const layout = layoutOf(attrs)
  const settings = (attrs.sheet as SheetSettings | undefined) ?? DEFAULT_SHEET
  let sheet = known.get(layout ?? settings)
  if (!sheet) known.set(layout ?? settings, (sheet = layout ? measureLayout(layout) : measure(settings)))
  return sheet
}

/** Haut de la feuille de ce rang, à partir de zéro. */
export const sheetTop = (sheet: Sheet, index: number) => index * (sheet.height + SHEET_GAP)
