/** Pixels par millimètre à 100 % : une feuille A4 fait 744 pixels de large. */
const PX_PER_MM = 3.543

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
  /** Dimensions de la zone de texte. */
  textWidth: number
  textHeight: number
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
    textWidth: width - 2 * margin,
    textHeight: height - 2 * margin,
    mm: { width: wide, height: high, margin: side },
  }
}

const known = new WeakMap<SheetSettings, Sheet>()

/** La feuille d'un document, d'après ses attributs. */
export function sheetOf(attrs: { [name: string]: unknown }): Sheet {
  const settings = (attrs.sheet as SheetSettings | undefined) ?? DEFAULT_SHEET
  let sheet = known.get(settings)
  if (!sheet) known.set(settings, (sheet = measure(settings)))
  return sheet
}

/** Haut de la feuille de ce rang, à partir de zéro. */
export const sheetTop = (sheet: Sheet, index: number) => index * (sheet.height + SHEET_GAP)
