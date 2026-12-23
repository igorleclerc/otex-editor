import type { Bands } from './bands'
import { PX_PER_MM } from './typography'

/** Pixels par point de LaTeX, à l'échelle exacte de la feuille. */
const PX_PER_PT = (25.4 / 72.27) * PX_PER_MM

/** Les polices que l'écran sait montrer, et de combien leur ligne d'écriture est sous le milieu de la ligne. */
export const FACES = {
  roman: { css: "'Latin Modern Roman', serif", drop: 0.4185 },
  sans: { css: "'Latin Modern Sans', sans-serif", drop: 0.4225 },
  charter: { css: "'XCharter', serif", drop: 0.3635 },
  times: { css: "'TeX Gyre Termes', serif", drop: 0.387 },
  palatino: { css: "'TeX Gyre Pagella', serif", drop: 0.2225 },
  helvetica: { css: "'TeX Gyre Heros', sans-serif", drop: 0.432 },
} as const
export type Face = keyof typeof FACES

/** La taille d'un texte et la distance entre deux de ses lignes, en pixels. */
export interface TextSize {
  size: number
  line: number
}

/** Les distances vont d'une ligne d'écriture à l'autre, comme dans LaTeX. */
export interface HeadingLayout extends TextSize {
  before: number
  after: number
  bold: boolean
  italic: boolean
  smallCaps: boolean
  /** Espace entre le numéro et le titre. */
  gap: number
  /** Pour un chapitre, dont le numéro a sa propre ligne : sa taille, et sa distance au titre. */
  number: { size: number; drop: number } | null
}

export interface ListLayout {
  /** Le signe de chaque niveau ; `null` pour une liste numérotée. */
  markers: string[] | null
  indents: number[]
  before: number
  between: number
  after: number
}

export interface CaptionLayout extends TextSize {
  figure: string
  table: string
  /** Ce qui sépare le numéro de la légende. */
  end: string
  bold: boolean
  smallCaps: boolean
  /** Du bas de l'image à la légende, et de la légende au haut du tableau. */
  above: number
  below: number
  /** Une légende placée en tête : du texte à la légende, puis de la légende au tableau. */
  first: { before: number; below: number }
}

/** La mise en page d'un fichier `.tex`, en pixels à 100 %. */
export interface PageLayout {
  width: number
  height: number
  left: number
  /** Du haut de la feuille à la première ligne d'écriture. */
  firstLine: number
  textWidth: number
  textHeight: number
  /** Du haut de la zone de texte à la première ligne d'écriture. */
  topSkip: number
  face: Face
  language: 'fr' | 'en' | null
  text: TextSize
  parSkip: number
  /** De combien LaTeX accepte d'étirer cet espace, et ce qu'il lui en coûte de laisser une ligne seule en bas ou en haut d'une page. */
  parStretch: number
  club: number
  widow: number
  indent: number
  /** Retrait du paragraphe qui suit un titre. */
  firstIndent: number
  headings: [HeadingLayout, HeadingLayout, HeadingLayout]
  bullets: ListLayout
  numbers: ListLayout
  caption: CaptionLayout
  /** Une figure ou un tableau : interligne, distance au texte qui précède et au texte qui suit. */
  float: { line: number; before: number; after: number; shrink: number }
  note: TextSize & { indent: number; gap: number; shrink: number; isRaised: boolean }
  /** `null` : l'en-tête et le pied de page du document. Les distances vont du bord de la feuille à la ligne d'écriture. */
  bands: { content: Bands; size: number; header: number; footer: number }
  equation: number
  references: { indent: number; between: number }
  /** Vrai si LaTeX a mesuré ces valeurs ; elles sont sinon déduites des réglages du fichier. */
  isMeasured: boolean
}

export const px = (points: number) => Math.round(points * PX_PER_PT * 1000) / 1000

/** Tailles et interlignes des classes standard, en points : 10, 11 et 12 pt. */
const SIZES = {
  normal: [[10, 12], [10.95, 13.6], [12, 14.5]],
  small: [[9, 11], [10, 12], [10.95, 13.6]],
  footnote: [[8, 9.5], [9, 11], [10, 12]],
  large: [[12, 14], [12, 14], [14.4, 18]],
  Large: [[14.4, 18], [14.4, 18], [17.28, 22]],
  huge: [[20.74, 25], [20.74, 25], [24.88, 30]],
  Huge: [[24.88, 30], [24.88, 30], [24.88, 30]],
} as const

/** La police la plus proche de celle que nomme le PDF ou le réglage du fichier. */
export function faceOf(name: string): Face {
  if (/charter|bch/i.test(name)) return 'charter'
  if (/pagella|palatino|palladio|pplr?\b|newpx|mathpazo/i.test(name)) return 'palatino'
  if (/heros|helvet|arial|nimbussan|liberationsans|phvr?\b/i.test(name)) return 'helvetica'
  if (/termes|times|nimbusrom|stix|tinos|liberationserif|ptmr?\b|newtx|mathptmx/i.test(name)) return 'times'
  return /lmsans|cmss|sfss|sans/i.test(name) ? 'sans' : 'roman'
}

const UNITS: Record<string, number> = { pt: 1, bp: 1.00375, mm: 2.84528, cm: 28.4528, in: 72.27, pc: 12, dd: 1.07 }

function setting(source: string, name: string, own: Record<string, number>): number | null {
  const value = [...source.matchAll(new RegExp(String.raw`^[^%\n]*(?:\\(?:setlength|addtolength)\s*\{?\\${name}\}?\s*\{|\\${name}\s*=?\s*)(-?[\d.]*)\s*(\\?[a-z]+)`, 'gm'))].at(-1)
  if (!value) return null
  const unit = UNITS[value[2]] ?? own[value[2]]
  return unit === undefined ? null : (value[1] === '' ? 1 : Number(value[1])) * unit
}

/** Marges du fichier, en points. */
function readGeometry(source: string, width: number, height: number) {
  const given = new Map<string, string>()
  for (const [, first = '', second = ''] of source.matchAll(/^[^%\n]*(?:\\usepackage\s*\[([^\]]*)\]\s*\{geometry\}|\\(?:new)?geometry\s*\{([^{}]*)\})/gm)) {
    for (const part of `${first},${second}`.split(',')) {
      const [name, value = ''] = part.split('=').map((text) => text.trim())
      if (name) given.set(name, value)
    }
  }
  if (!given.size) return null
  const read = (...names: string[]) => {
    for (const name of names) {
      const [, value, unit] = /^([\d.]+)\s*([a-z]+)$/.exec(given.get(name) ?? '') ?? []
      if (unit in UNITS) return Number(value) * UNITS[unit]
    }
    return null
  }
  const all = (...names: string[]) => read(...names, 'margin')
  const left = all('left', 'lmargin', 'inner', 'hmargin') ?? width * 0.15
  const right = all('right', 'rmargin', 'outer', 'hmargin') ?? width * 0.15
  const top = all('top', 'tmargin', 'vmargin') ?? height * 0.12
  const bottom = all('bottom', 'bmargin', 'vmargin') ?? height * 0.18
  return { left, top, textWidth: read('textwidth', 'width') ?? width - left - right, textHeight: read('textheight', 'height') ?? height - top - bottom }
}

/**
 * La mise en page qu'annoncent les réglages d'un fichier : de quoi l'afficher dès l'ouverture.
 * LaTeX donne ensuite les mesures exactes.
 */
export function readLayout(setup: string, classOptions: string, hasChapters: boolean, language: PageLayout['language']): PageLayout {
  const row = /\b12pt\b/.test(classOptions) ? 2 : /\b11pt\b/.test(classOptions) ? 1 : 0
  const uses = (name: string) => new RegExp(String.raw`^[^%\n]*\\usepackage\s*(\[[^\]]*\])?\s*\{([^{}]*,)?\s*${name}\s*(,[^{}]*)?\}`, 'm').test(setup)
  const has = (command: string) => new RegExp(String.raw`^[^%\n]*\\${command}\b`, 'm').test(setup)
  const [, spread] = /^[^%\n]*\\(?:setstretch|linespread)\s*\{([\d.]+)\}/m.exec(setup) ?? []
  const stretch = spread ? Number(spread) || 1 : has('doublespacing') ? [1.667, 1.618, 1.655][row] : has('onehalfspacing') ? [1.25, 1.213, 1.241][row] : 1
  const sized = (name: keyof typeof SIZES, by = stretch): TextSize => ({ size: px(SIZES[name][row][0]), line: px(SIZES[name][row][1] * by) })
  const isFrench = language === 'fr'

  const isLandscape = /\blandscape\b/.test(setup) || /\blandscape\b/.test(classOptions)
  const paper = `${classOptions},${/\\(?:usepackage\s*\[([^\]]*)\]\s*\{geometry\}|geometry\s*\{([^{}]*)\})/.exec(setup)?.slice(1).join() ?? ''}`
  const sides = /\ba5paper\b/.test(paper) ? [420.9, 597.5] : /\bletterpaper\b/.test(paper) ? [614.3, 795] : [597.51, 845.05]
  const [width, height] = isLandscape ? sides.toReversed() : sides
  const [normal, baseline] = SIZES.normal[row]
  const topSkip = [10, 11, 12][row]
  const lines = Math.floor((height - 72.27 * 3.5) / baseline)
  const measure = [345, 360, 390][row]
  const page = readGeometry(setup, width, height) ?? { left: (width - measure) / 2, top: 125, textWidth: measure, textHeight: lines * baseline + topSkip }

  const text = sized('normal')
  const own = { em: normal, ex: normal * 0.43, '\\baselineskip': baseline * stretch }
  const isSpaced = uses('parskip')
  const parSkip = px(setting(setup, 'parskip', own) ?? (isSpaced ? (baseline * stretch) / 2 : 0))
  const indent = px(setting(setup, 'parindent', own) ?? (isSpaced ? 0 : [15, 17, 17.6][row]))
  const ex = px(normal * 0.43)
  const heading = (name: keyof typeof SIZES, before: number, after: number): HeadingLayout => {
    const { size, line } = sized(name)
    return {
      size,
      line,
      before: before * ex + parSkip + line,
      after: after * ex + parSkip + text.line,
      bold: true,
      italic: false,
      smallCaps: false,
      gap: size,
      number: null,
    }
  }
  const chapter: HeadingLayout = {
    ...heading('Huge', 0, 0),
    before: px(50) + sized('huge').line,
    after: px(40) + parSkip + text.line,
    number: { size: sized('huge').size, drop: px(20) + sized('Huge').line },
  }
  const section = heading('Large', 3.5, 2.3)
  const subsection = heading('large', 3.25, 1.5)
  const space = isFrench ? 0 : px([8, 9, 10][row])
  const list = (markers: string[] | null, tight: boolean): ListLayout => ({
    markers,
    indents: [px(normal * 2.5), px(normal * 2.2)],
    before: (tight ? 0 : space) + parSkip + text.line,
    between: (tight ? 0 : space) + text.line,
    after: (tight ? 0 : space) + parSkip + text.line,
  })
  const caption = sized('normal', 1)
  const note = sized('footnote', 1)
  const bandsPlace = px(height - page.top - page.textHeight - 30)
  const NONE = { show: 'none' } as const
  return {
    width: px(width),
    height: px(height),
    left: px(page.left),
    firstLine: px(page.top + topSkip),
    textWidth: px(page.textWidth),
    textHeight: px(page.textHeight),
    topSkip: px(topSkip),
    face: readFace(setup),
    language,
    text,
    parSkip,
    parStretch: px(isSpaced ? 2 : 1),
    club: 150,
    widow: 150,
    indent,
    firstIndent: isFrench ? indent : 0,
    headings: hasChapters ? [chapter, section, subsection] : [section, subsection, heading('normal', 3.25, 1.5)],
    bullets: list(isFrench ? ['—', '—'] : ['•', '–'], isFrench),
    numbers: list(null, false),
    caption: {
      ...caption,
      figure: 'Figure',
      table: 'Table',
      end: isFrench ? ' – ' : ': ',
      bold: false,
      smallCaps: isFrench,
      above: px(10) + caption.line,
      below: caption.line,
      first: { before: px(22) + caption.line, below: caption.line },
    },
    float: { line: caption.line, before: px(12), after: px(12) + text.line + parSkip, shrink: px(2) },
    note: { ...note, indent: px(normal), gap: px(10), shrink: px(2), isRaised: !isFrench },
    bands: {
      content: { header: [NONE, NONE, NONE], footer: [NONE, { show: 'page' }, NONE], rule: false },
      size: text.size,
      header: px(page.top - 25),
      footer: bandsPlace,
    },
    equation: px(normal),
    references: { indent: px(normal), between: 0 },
    isMeasured: false,
  }
}

function readFace(setup: string): Face {
  const packages = [...setup.matchAll(/^[^%\n]*\\usepackage\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/gm)].map(([, names]) => names).join()
  const chosen = /\\setmainfont\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/.exec(setup)?.[1]
  const isSans = /\\renewcommand\s*\{?\\familydefault\}?\s*\{\s*\\sfdefault\s*\}/.test(setup)
  if (isSans) return /helvet|tgheros|arial/i.test(packages) ? 'helvetica' : 'sans'
  // Ces polices sans empattement ne servent qu'à la demande.
  return faceOf((chosen ?? packages).replace(/helvet|tgheros|[^,]*sans[^,]*/gi, chosen ? '$&' : ''))
}

/** La place de la ligne d'écriture dans une ligne de texte à l'écran, depuis le haut puis depuis le bas. */
export const above = ({ size, line }: TextSize, face: Face) => line / 2 + FACES[face].drop * size
export const below = ({ size, line }: TextSize, face: Face) => line / 2 - FACES[face].drop * size

const isText = (value: string) => JSON.stringify(value)

/** Les réglages que lit la feuille de style de la page. */
export function layoutStyle(layout: PageLayout): string {
  const { face, text, headings, bullets, numbers, caption, float, note, parSkip } = layout
  const over = (own: TextSize) => above(own, face)
  const under = (own: TextSize) => below(own, face)
  const values: Record<string, string | number> = {
    '--par-skip': parSkip,
    '--par-indent': layout.indent,
    '--first-indent': layout.firstIndent,
    '--equation-skip': layout.equation,
    '--reference-indent': layout.references.indent,
    '--reference-skip': layout.references.between,
    '--float-line': String(float.line / text.size),
    '--text-line': String(text.line / text.size),
    '--float-before': float.before - under(text),
    '--float-after': float.after - over(text),
    '--caption-size': caption.size,
    '--caption-line': caption.line,
    '--caption-above': caption.above - over(caption),
    '--caption-below': Math.max(0, caption.below - caption.line),
    '--caption-first-before': caption.first.before - under(text) - over(caption),
    '--caption-first-below': Math.max(0, caption.first.below - caption.line),
    '--caption-after': float.after - under(caption) - over(text),
    '--caption-end': isText(caption.end),
    '--caption-weight': caption.bold ? 'bold' : 'normal',
    '--caption-caps': caption.smallCaps ? 'small-caps' : 'normal',
    '--note-size': note.size,
    '--note-line': note.line,
    '--note-indent': note.indent,
  }
  headings.forEach((own, index) => {
    const name = `--h${index + 1}`
    const { number } = own
    Object.assign(values, {
      [`${name}-size`]: own.size,
      [`${name}-line`]: own.line,
      // Un chapitre commence une page : l'espace compte alors depuis le haut de la feuille.
      [`${name}-before`]: number ? own.before - layout.topSkip + over(text) - over({ size: number.size, line: number.drop }) : own.before - under(text) - over(own),
      [`${name}-after`]: own.after - under(own) - over(text),
      [`${name}-gap`]: own.gap,
      [`${name}-weight`]: own.bold ? 'bold' : 'normal',
      [`${name}-style`]: own.italic ? 'italic' : 'normal',
      [`${name}-caps`]: own.smallCaps ? 'small-caps' : 'normal',
      ...(number && {
        [`${name}-number-size`]: number.size,
        [`${name}-number-line`]: number.drop,
        [`${name}-number-after`]: number.drop - under({ size: number.size, line: number.drop }) - over(own),
      }),
    })
  })
  for (const [name, list] of [['bullets', bullets], ['numbers', numbers]] as const) {
    values[`--${name}-before`] = list.before - text.line
    values[`--${name}-between`] = list.between - text.line
    values[`--${name}-after`] = list.after - text.line
    list.indents.forEach((indent, level) => (values[`--${name}-indent-${level + 1}`] = indent))
    list.markers?.forEach((marker, level) => (values[`--${name}-marker-${level + 1}`] = isText(`${marker}\u00a0\u00a0`)))
  }
  return Object.entries(values)
    .map(([name, value]) => `${name}: ${typeof value === 'number' ? `${Number(value.toFixed(3))}px` : value}`)
    .join('; ')
}

/** « Tableau 1 » ou « Table 1 », selon ce qu'écrit le fichier. */
export const captionName = (kind: 'figure' | 'table', attrs: { [name: string]: unknown }) =>
  layoutOf(attrs)?.caption[kind] ?? (kind === 'figure' ? 'Figure' : attrs.language === 'fr' ? 'Tableau' : 'Table')

export const layoutOf = (attrs: { [name: string]: unknown }) => (attrs.layout ?? null) as PageLayout | null
