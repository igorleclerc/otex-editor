import { t } from '../i18n/index.svelte'
import { ACCENTS, CHARACTERS, LIGATURES } from './latex-characters'
import { expand, resolveColor, type Definitions } from './latex-macros'
import type { Picture } from './image'
import { mathError } from './math'
import { mathMarkup } from './math-markup'
import type { CitedItem, Span } from './references'
import { labelId } from './targets'
import { TexError, tokenize, type TexNode } from './tex-tokens'
import { PX_PER_PT } from './typography'

/** Ce qu'un passage LaTeX donne à voir. */
export type Painted = string | PaintedElement | PaintedMath
export interface PaintedElement {
  tag: 'div' | 'span' | 'sup' | 'sub' | 'table' | 'tr' | 'td' | 'ul' | 'ol' | 'li' | 'img' | 'pre' | 'figcaption'
  class?: string
  style?: Record<string, string>
  attributes?: Record<string, string>
  children: Painted[]
}
interface PaintedMath {
  math: string
}

export interface Painting {
  children: Painted[]
  /** Faux s'il manque quelque chose que seul LaTeX sait dessiner. */
  isExact: boolean
  /** Une page de garde occupe toute la feuille. */
  isFullPage: boolean
}

/** Ce que le passage reprend du document. */
export interface PaintContext {
  definitions: Definitions
  /** Les images, d'après le nom que leur donne le fichier. */
  pictures: ReadonlyMap<string, Picture>
  isFrench: boolean
  /** `\maketitle` prend toute une page. */
  hasTitlePage?: boolean
  /** Taille du texte, en points. */
  fontSize: number
  textWidth: number
  textHeight: number
  /** Le nom que le fichier donne aux figures et aux tableaux. */
  captionNames: Record<'figure' | 'table', string>
  /** Le numéro que porte le prochain élément. */
  nextNumber: (kind: 'figure' | 'table' | 'equation') => string
  /** Ce qu'écrit un renvoi, ou `null` si sa cible n'existe pas. */
  reference: (label: string, command: string) => string | null
  /** Le texte d'une citation, ou `null` si une source manque. */
  citation: (items: CitedItem[]) => Span[] | null
}

/** La mise en forme en cours, comme LaTeX la garde jusqu'à la fin du groupe. */
interface Scope {
  align: 'justify' | 'left' | 'center' | 'right'
  /** En pixels. */
  size: number
  bold: boolean
  italic: boolean
  smallCaps: boolean
  underline: boolean
  upperCase: boolean
  family: 'serif' | 'sans' | 'mono' | null
  color: string | null
  left: string | null
  right: string | null
  stretch: number
  ruleColor: string | null
}

/** Ce qui remplit une ligne : une espace, un filet ou des points. */
interface Fill {
  fill: 'space' | 'rule' | 'dots'
}
interface Break {
  gap: string | null
}
type Piece = Painted | Fill | Break
const isFill = (piece: Piece): piece is Fill => typeof piece === 'object' && 'fill' in piece
const isBreak = (piece: Piece): piece is Break => typeof piece === 'object' && 'gap' in piece

/** Le texte en cours d'écriture : des blocs, puis un paragraphe pas encore fini. */
interface Flow {
  blocks: Painted[]
  line: Piece[]
  /** Pour les légendes : ce que l'on compte ici. */
  float: 'figure' | 'table' | null
  isSubfigure?: boolean
}
/** Ce que LaTeX laisse de chaque côté d'une cellule, en pixels. */
const TABCOLSEP = 7.5

const newFlow = (float: Flow['float'] = null): Flow => ({ blocks: [], line: [], float })

/** Les tailles de LaTeX, en points, pour un document en 10, 11 et 12 points. */
const SIZES: Record<string, [number, number, number]> = {
  tiny: [5, 6, 6],
  scriptsize: [7, 8, 8],
  footnotesize: [8, 9, 10],
  small: [9, 10, 10.95],
  normalsize: [10, 10.95, 12],
  large: [12, 12, 14.4],
  Large: [14.4, 14.4, 17.28],
  LARGE: [17.28, 17.28, 20.74],
  huge: [20.74, 20.74, 24.88],
  Huge: [24.88, 24.88, 24.88],
}

const TITLES: Record<string, string> = { part: 'Huge', chapter: 'huge', section: 'Large', subsection: 'large' }

/** Elles ne se voient pas. Le nombre est celui de leurs arguments. */
const SILENT: Record<string, number> = {
  addcontentsline: 3, addtocontents: 2, addtocounter: 2, addtolength: 2, allowbreak: 0, appendix: 0, arraybackslash: 0,
  backmatter: 0, balance: 0, bibliographystyle: 1, bigskipamount: 0, boldmath: 0, captionsetup: 1, cleardoublepage: 0,
  clearpage: 0, columncolor: 1, endgraf: 0, endfirsthead: 0, endfoot: 0, endhead: 0, endlastfoot: 0, FloatBarrier: 0,
  flushbottom: 0, fontencoding: 1, fontfamily: 1, fontseries: 1, fontshape: 1, frenchspacing: 0, frontmatter: 0,
  graphicspath: 1, hypersetup: 1, hyphenation: 1, ignorespaces: 0, indent: 0, index: 1, label: 1, leavevmode: 0,
  linespread: 1, listoftodos: 0, mainmatter: 0, makeatletter: 0, makeatother: 0, makeglossaries: 0, makeindex: 0,
  markboth: 2, markright: 1, newcounter: 1, newlength: 1, newpage: 0, newtheorem: 2, nobreak: 0, nocite: 1, noindent: 0, nopagebreak: 0,
  null: 0, onehalfspacing: 0, pagebreak: 0, pagecolor: 1, pagenumbering: 1, pagestyle: 1, pgfplotsset: 1, phantomsection: 0,
  protect: 0, raggedbottom: 0, relax: 0, samepage: 0, selectfont: 0, selectlanguage: 1, setcounter: 2, setlist: 1, singlespacing: 0,
  sisetup: 1, sloppy: 0, strut: 0, theoremstyle: 1, thispagestyle: 1, tikzset: 1, unskip: 0, usetikzlibrary: 1, vphantom: 1,
  urlstyle: 1, '/': 0, '@': 0,
}

const ASSIGNABLE = /^(leftskip|rightskip|parindent|parskip|parfillskip|tabcolsep|arraystretch|baselineskip|fboxsep|fboxrule|arrayrulewidth|topskip|hsize|emergencystretch|tolerance|hbadness|hfuzz|extrarowheight|columnsep|aboverulesep|belowrulesep|abovecaptionskip|belowcaptionskip|itemsep|parsep|topsep|hangindent|hangafter)$/

const SWITCHES: Record<string, Partial<Scope>> = {
  bf: { bold: true },
  bfseries: { bold: true },
  mdseries: { bold: false },
  it: { italic: true },
  itshape: { italic: true },
  slshape: { italic: true },
  em: { italic: true },
  upshape: { italic: false, smallCaps: false },
  sc: { smallCaps: true },
  scshape: { smallCaps: true },
  sffamily: { family: 'sans' },
  sf: { family: 'sans' },
  ttfamily: { family: 'mono' },
  tt: { family: 'mono' },
  rmfamily: { family: 'serif' },
  normalfont: { bold: false, italic: false, smallCaps: false, family: null },
  centering: { align: 'center' },
  raggedright: { align: 'left' },
  RaggedRight: { align: 'left' },
  raggedleft: { align: 'right' },
  justifying: { align: 'justify' },
}
const STYLES: Record<string, Partial<Scope>> = {
  textbf: { bold: true },
  textmd: { bold: false },
  textit: { italic: true },
  textsl: { italic: true },
  textup: { italic: false, smallCaps: false },
  textsc: { smallCaps: true },
  textsf: { family: 'sans' },
  texttt: { family: 'mono' },
  textrm: { family: 'serif' },
  textnormal: { bold: false, italic: false, smallCaps: false, family: null },
  underline: { underline: true },
  uline: { underline: true },
  MakeUppercase: { upperCase: true },
  uppercase: { upperCase: true },
  // Des boîtes qui ne changent rien à voir.
  mbox: {},
  hbox: {},
  text: {},
  ensuremath: {},
  smash: {},
  texorpdfstring: {},
}
const SYMBOLS: Record<string, string> = {
  ...CHARACTERS,
  textbullet: '•',
  textperiodcentered: '·',
  textquoteright: '’',
  textquoteleft: '‘',
  textquotedblleft: '“',
  textquotedblright: '”',
  guillemotleft: '«',
  guillemotright: '»',
  texttrademark: '™',
  textrightarrow: '→',
  textleftarrow: '←',
  texttimes: '×',
  textsection: '§',
  S: '§',
  P: '¶',
  dag: '†',
  ddag: '‡',
  textdagger: '†',
  textbar: '|',
  textless: '<',
  textgreater: '>',
  textunderscore: '_',
  textdollar: '$',
  percent: '%',
  slash: '/',
  LaTeX: 'LaTeX',
  TeX: 'TeX',
  checkmark: '✓',
  quad: '\u2003',
  qquad: '\u2003\u2003',
  enspace: '\u2002',
  enskip: '\u2002',
  thinspace: '\u202f',
  nobreakspace: '\u00a0',
  ';': '\u2005',
  ':': '\u2005',
  '!': '',
  '>': '\u2005',
  no: 'n° ',
  No: 'N° ',
  ier: 'er',
  iere: 're',
  ieme: 'e',
  primo: '1° ',
  secundo: '2° ',
}
const LINE_FILLS: Record<string, Fill['fill']> = { hfill: 'space', hfil: 'space', hss: 'space', hrulefill: 'rule', dotfill: 'dots' }

const CITATION = /^(cite|citep|parencite|autocite|footcite|citet|textcite|citeauthor|citeyear|fullcite)$/

/** Les sources citées, d'après les arguments de la commande. */
export const citedItems = (command: string, page: string, keys: string): CitedItem[] => {
  const names = keys.split(',').map((key) => key.trim())
  return names.map((key, index) => ({
    key,
    page: index === names.length - 1 ? page.replace(/^pp?\.[~ ]*/, '') : '',
    ...(/^(citet|textcite)$/.test(command) && { prose: true }),
  }))
}

/** Les citations écrites dans un passage laissé en LaTeX. */
export const rawCitations = (latex: string): CitedItem[][] =>
  [...latex.matchAll(/\\([a-zA-Z]+)\s*(?:\[([^\][]*)\])?\s*\{([^{}]*)\}/g)].flatMap(([, command, page = '', keys]) =>
    CITATION.test(command) ? [citedItems(command, page, keys)] : [],
  )

const element = (tag: PaintedElement['tag'], children: Painted[], rest: Omit<PaintedElement, 'tag' | 'children'> = {}): PaintedElement => ({ tag, children, ...rest })

const UNITS: Record<string, number> = { pt: 1, bp: 1.004, mm: 2.845, cm: 28.45, in: 72.27, pc: 12, dd: 1.07, sp: 0 }

/** Lit une longueur de LaTeX, comme « 0.5\textwidth - 1cm ». `fill` pour celle qui prend toute la place. */
function length(text: string, textHeight: number, textWidth: number): string | null {
  const source = text.replace(/\\(dimexpr|relax|fboxsep|fboxrule|tabcolsep|arrayrulewidth)\b/g, (_, name) => ({ fboxsep: '3pt', fboxrule: '0.4pt', tabcolsep: '6pt', arrayrulewidth: '0.4pt' })[name as string] ?? '')
    .replace(/(\d)3pt/g, (_, count) => `${Number(count) * 3}pt`)
    .replace(/(\d)0\.4pt/g, (_, count) => `${Number(count) * 0.4}pt`)
    .replace(/(\d)6pt/g, (_, count) => `${Number(count) * 6}pt`)
    .replace(/\s+(plus|minus)\s*[^+-]*$/, '')
    .trim()
  if (/^(\\fill|\\stretch\s*\{?.*\}?)$/.test(source)) return 'fill'
  const terms: string[] = []
  let position = 0
  for (const match of source.matchAll(/\s*([+-]?)\s*(\d*[.,]?\d*)\s*(pt|bp|mm|cm|in|pc|dd|sp|em|ex|\\[a-zA-Z]+)\s*/g)) {
    if (match.index !== position) return null
    position += match[0].length
    const [, sign, number, unit] = match
    const value = Number(number.replace(',', '.') || 1) * (sign === '-' ? -1 : 1)
    const rounded = (amount: number) => String(Number((value * amount).toFixed(3)))
    if (unit in UNITS) terms.push(`${rounded(UNITS[unit] * PX_PER_PT)}px`)
    else if (unit === 'em') terms.push(`${rounded(1)}em`)
    else if (unit === 'ex') terms.push(`${rounded(0.43)}em`)
    else if (/^\\(textwidth|linewidth|columnwidth|hsize)$/.test(unit)) terms.push(`${rounded(textWidth)}px`)
    else if (/^\\(textheight|paperheight|vsize)$/.test(unit)) terms.push(`${rounded(textHeight)}px`)
    else if (/^\\(baselineskip|normalbaselineskip|parskip)$/.test(unit)) terms.push(`${rounded(1.2)}em`)
    else if (unit === '\\parindent') terms.push(`${rounded(1.5)}em`)
    else return null
  }
  if (!terms.length || position !== source.length) return null
  return terms.length === 1 ? terms[0] : `calc(${terms.join(' + ')})`
}

const FAMILIES = { serif: 'inherit', sans: "'Latin Modern Sans', sans-serif", mono: 'var(--mono)' }

/** Les valeurs d'une suite d'options : « width=3cm, title={Un, deux} ». */
function options(text: string): Map<string, string> {
  const result = new Map<string, string>()
  for (const [, name, value = ''] of text.matchAll(/\s*([^=,{}]+?)\s*(?:=\s*((?:\{(?:[^{}]|\{[^{}]*\})*\}|[^,{])*))?(?:,|$)/g)) {
    result.set(name, value.trim().replace(/^\{([^]*)\}$/, '$1'))
  }
  return result
}

interface Column {
  align: Scope['align']
  /** Une largeur CSS, `X` pour partager la place qui reste, `null` pour celle du contenu. */
  width: string | null
  before: string
  after: string
  hasRule: boolean
}

class Painter {
  readonly #context: PaintContext
  readonly #colors: ReadonlyMap<string, string>
  readonly #columns: Definitions['columns']
  readonly #title: Definitions['title']
  isExact = true
  isFullPage = false
  #subfigures = 0

  constructor(context: PaintContext, definitions: Definitions) {
    this.#context = context
    this.#width = context.textWidth
    this.#colors = definitions.colors
    this.#columns = definitions.columns
    this.#title = definitions.title
  }

  get scope(): Scope {
    return {
      align: 'justify',
      size: this.#size('normalsize'),
      bold: false,
      italic: false,
      smallCaps: false,
      underline: false,
      upperCase: false,
      family: null,
      color: null,
      left: null,
      right: null,
      stretch: 1,
      ruleColor: null,
    }
  }

  #size(name: string) {
    const { fontSize } = this.#context
    // La taille courante est celle du document, au pixel près.
    if (name === 'normalsize') return fontSize * PX_PER_PT
    return SIZES[name][fontSize <= 10 ? 0 : fontSize <= 11 ? 1 : 2] * PX_PER_PT
  }

  /** `\\textwidth` change dans une boîte : on suit la largeur de celle où l'on se trouve. */
  #width: number
  #length = (text: string | null) => (text === null ? null : length(text, this.#context.textHeight, this.#width))

  /** Dessine le contenu d'une boîte de cette largeur. */
  #within<T>(width: string | null, draw: () => T): T {
    const outer = this.#width
    if (/^[\d.]+px$/.test(width ?? '')) this.#width = Number.parseFloat(width!)
    try {
      return draw()
    } finally {
      this.#width = outer
    }
  }

  #color(text: string | null, model: string | null = null): string | null {
    if (text === null) return null
    const value = model ? null : resolveColor(text, this.#colors)
    if (!value) this.isExact = false
    return value
  }

  /** Le style d'un morceau de texte, sans ce qui vient du paragraphe. */
  #styleOf(scope: Scope): Record<string, string> {
    const base = this.#size('normalsize')
    return {
      ...(scope.size !== base && { 'font-size': `${Number(scope.size.toFixed(2))}px` }),
      ...(scope.bold && { 'font-weight': 'bold' }),
      ...(scope.italic && { 'font-style': 'italic' }),
      ...(scope.smallCaps && { 'font-variant-caps': 'small-caps' }),
      ...(scope.underline && { 'text-decoration': 'underline' }),
      ...(scope.upperCase && { 'text-transform': 'uppercase' }),
      ...(scope.family && { 'font-family': FAMILIES[scope.family] }),
      ...(scope.color && { color: scope.color }),
    }
  }

  #write(flow: Flow, scope: Scope, text: string) {
    if (!text) return
    const style = this.#styleOf(scope)
    const last = flow.line.at(-1)
    if (!Object.keys(style).length) {
      if (typeof last === 'string') flow.line[flow.line.length - 1] = last + text
      else flow.line.push(text)
    } else if (
      typeof last === 'object' && 'tag' in last && last.class === 'text' && typeof last.children[0] === 'string' &&
      JSON.stringify(last.style) === JSON.stringify(style)
    ) last.children[0] += text
    else flow.line.push(element('span', [text], { class: 'text', style }))
  }

  /** Les lignes d'un paragraphe : LaTeX les coupe aussi où l'auteur le demande. */
  #lines(pieces: Piece[]): Painted[] {
    const isBlank = (piece: Piece | undefined) => typeof piece === 'string' && !piece.trim()
    const rows: { pieces: Piece[]; gap: string | null }[] = [{ pieces: [], gap: null }]
    for (const piece of pieces) {
      if (isBreak(piece)) {
        rows.at(-1)!.gap = piece.gap
        rows.push({ pieces: [], gap: null })
      } else rows.at(-1)!.pieces.push(piece)
    }
    for (const row of rows) {
      while (isBlank(row.pieces[0])) row.pieces.shift()
      while (isBlank(row.pieces.at(-1))) row.pieces.pop()
      row.pieces = row.pieces.map((piece, index, { length }) => {
        const trim = (text: string) => {
          const start = index ? text : text.replace(/^ +/, '')
          return index === length - 1 ? start.replace(/ +$/, '') : start
        }
        if (typeof piece === 'string') return trim(piece)
        if ('tag' in piece && piece.class === 'text') return { ...piece, children: [trim(piece.children[0] as string)] }
        return piece
      })
    }
    if (!rows.at(-1)!.pieces.length && rows.length > 1) rows.pop()
    const drawn = rows.map(({ pieces, gap }) => {
      const style: Record<string, string> = gap ? { 'margin-bottom': gap } : {}
      if (!pieces.some(isFill)) return element('div', pieces.length ? (pieces as Painted[]) : ['\u00a0'], { style })
      // Chaque morceau garde sa largeur, et les espaces élastiques se partagent le reste.
      const parts: PaintedElement[] = [element('span', [])]
      for (const piece of pieces) {
        if (isFill(piece)) parts.push(element('span', [], { class: `fill ${piece.fill}` }), element('span', []))
        else parts.at(-1)!.children.push(piece as Painted)
      }
      return element('div', parts.filter(({ class: name, children }) => name || children.length), { class: 'filled', style })
    })
    return drawn.length === 1 && !drawn[0].class && !Object.keys(drawn[0].style!).length ? drawn[0].children : drawn
  }

  /** Finit le paragraphe en cours, avec l'alignement qui vaut à cet endroit. */
  #end(flow: Flow, scope: Scope) {
    const pieces = flow.line
    flow.line = []
    const seen = pieces.filter((piece) => !(typeof piece === 'string' && !piece.trim()))
    if (!seen.length || seen.every(isBreak)) return
    // Une note écrite à part ne fait pas une ligne vide.
    if (seen.every((piece) => typeof piece === 'object' && 'tag' in piece && piece.class?.startsWith('note-only'))) {
      flow.blocks.push(...(seen as Painted[]))
      return
    }
    const [only] = seen
    if (seen.length === 1 && typeof only === 'object' && 'tag' in only && only.class?.startsWith('box') && Math.abs(Number.parseFloat(only.style?.width ?? '') - this.#width) < 1) {
      flow.blocks.push({ ...only, tag: 'div', style: { ...only.style, width: '100%', display: 'block' } })
      return
    }
    const { 'font-size': size } = this.#styleOf(scope)
    flow.blocks.push(
      element('div', this.#lines(pieces), {
        class: 'par',
        style: {
          ...(scope.align !== 'justify' && { 'text-align': scope.align }),
          ...(size && { 'font-size': size }),
          ...(scope.left && { 'padding-left': scope.left }),
          ...(scope.right && { 'padding-right': scope.right }),
        },
      }),
    )
  }

  #space(flow: Flow, scope: Scope, height: string | null) {
    this.#end(flow, scope)
    if (height === 'fill') flow.blocks.push(element('div', [], { class: 'fill' }))
    else if (height) flow.blocks.push(element('div', [], { style: height.startsWith('-') ? { 'margin-top': height } : { height } }))
  }

  /** Un passage à part : une cellule, une boîte, une légende. */
  #inside(source: string, scope: Scope, isBlock = false): Painted[] {
    const flow = newFlow()
    const own = { ...scope }
    this.run(source, own, flow)
    if (!isBlock && !flow.blocks.length) return this.#lines(flow.line)
    this.#end(flow, own)
    return flow.blocks
  }

  /** Une partie de phrase, dans la même ligne. */
  #phrase(flow: Flow, source: string, scope: Scope) {
    this.run(source, { ...scope }, flow)
  }

  finish(flow: Flow, scope: Scope, isInline: boolean): Painted[] {
    if (isInline && !flow.blocks.length) return this.#lines(flow.line)
    this.#end(flow, scope)
    return flow.blocks
  }

  run(source: string, scope: Scope, flow: Flow) {
    this.#read(new Reader(tokenize(source), source), scope, flow)
  }

  #read(reader: Reader, scope: Scope, flow: Flow) {
    for (let item = reader.next(); item; item = reader.next()) {
      switch (item.type) {
        case 'space':
          this.#write(flow, scope, ' ')
          break
        case 'parbreak':
          this.#end(flow, scope)
          break
        case 'comment':
          break
        case 'text': {
          const text = item.value === '~' ? '\u00a0' : LIGATURES.reduce((text, [from, to]) => text.replace(from, to), item.value)
          this.#write(flow, scope, item.value === '&' ? ' ' : text)
          break
        }
        case 'math':
          this.#math(item.latex, item.display, null, scope, flow)
          break
        case 'verbatim':
          this.#verbatim(reader.textOf(item), scope, flow)
          break
        case 'group':
          this.#read(new Reader(item.children, reader.source), { ...scope }, flow)
          break
        case 'environment':
          this.#environment(item, reader.source, scope, flow)
          break
        case 'command':
          this.#command(item.name, reader, scope, flow)
      }
    }
  }

  #math(latex: string, isDisplay: boolean, number: string | null, scope: Scope, flow: Flow) {
    const clean = latex.replace(/\\label\{[^{}]*\}/g, '').replace(/%.*\n/g, '').replace(/\s+/g, ' ').trim()
    if (!clean) return
    if (mathError(clean)) this.isExact = false
    if (!isDisplay) {
      const style = this.#styleOf(scope)
      flow.line.push(element('span', [{ math: `\\textstyle ${clean}` }], { style }))
      return
    }
    this.#end(flow, scope)
    flow.blocks.push(
      element('div', [element('span', [{ math: `\\displaystyle ${clean}` }], { class: 'formula' })], {
        class: 'equation',
        ...(number && { attributes: { 'data-number': `(${number})` } }),
      }),
    )
  }

  #verbatim(source: string, scope: Scope, flow: Flow) {
    const [, name, body] = /^\\begin\{([^{}]*)\}([^]*)\\end\{\1\}$/.exec(source) ?? []
    if (name === 'comment' || name?.startsWith('filecontents')) return
    if (name === 'tikzpicture') this.#sketch(flow)
    else if (name) {
      this.#end(flow, scope)
      const code = name.startsWith('lstlisting') || name.startsWith('minted') ? body.replace(/^\s*(\[[^\]]*\])?(\{[^{}]*\})?/, '') : body
      flow.blocks.push(element('pre', [code.replace(/^[ \t]*\n|\s+$/g, '')]))
    } else {
      const [, , text = ''] = /^\\(?:verb|lstinline)\*?(.)([^]*).$/.exec(source) ?? []
      this.#write(flow, { ...scope, family: 'mono' }, text)
    }
  }

  /** La place d'un dessin que seul LaTeX sait faire. */
  #sketch(flow: Flow) {
    this.isExact = false
    if (!flow.line.some((piece) => typeof piece === 'object' && 'tag' in piece && piece.class === 'sketch')) {
      flow.line.push(element('span', [], { class: 'sketch' }))
    }
  }

  #box(children: Painted[], width: string | null, style: Record<string, string> = {}): PaintedElement {
    return element('span', children, { class: 'box', style: { ...(width && width !== 'fill' && { width }), ...style } })
  }

  #vertical(position: string | null): Record<string, string> {
    return { 'vertical-align': position?.includes('t') ? 'top' : position?.includes('b') ? 'bottom' : 'middle' }
  }

  #command(name: string, reader: Reader, scope: Scope, flow: Flow) {
    if (name in SWITCHES || name in SIZES) {
      Object.assign(scope, SWITCHES[name] ?? { size: this.#size(name) })
      reader.swallowSpace()
      return
    }
    if (name in STYLES) {
      const text = reader.argument()
      if (name === 'texorpdfstring') reader.argument()
      this.#phrase(flow, text ?? '', { ...scope, ...STYLES[name] })
      return
    }
    if (name in SYMBOLS) {
      if (/^[a-zA-Z]/.test(name)) reader.swallowSpace()
      // Un ordinal s'écrit en exposant.
      if (/^(ier|iere|ieme)$/.test(name)) flow.line.push(element('sup', [SYMBOLS[name]]))
      else this.#write(flow, scope, SYMBOLS[name])
      return
    }
    if (name in ACCENTS) {
      const letter = (reader.argument() ?? '').replace(/^\\([ij])$/, '$1')
      this.#write(flow, scope, (letter.slice(0, 1) + ACCENTS[name]).normalize('NFC') + letter.slice(1))
      return
    }
    if (name in LINE_FILLS) {
      flow.line.push({ fill: LINE_FILLS[name] })
      reader.swallowSpace()
      return
    }
    if (ASSIGNABLE.test(name)) {
      const value = reader.assignment()
      if (name === 'leftskip') scope.left = this.#length(value)
      else if (name === 'rightskip') scope.right = this.#length(value)
      else if (name === 'arraystretch') scope.stretch = Number(value) || 1
      return
    }
    if (name in SILENT) {
      reader.star()
      reader.option()
      const values = Array.from({ length: SILENT[name] }, () => reader.argument())
      if (name === 'newtheorem') reader.option()
      if (name === 'linespread') scope.stretch = Number(values[0]) || 1
      reader.swallowSpace()
      return
    }
    if (CITATION.test(name)) {
      reader.star()
      const first = reader.option()
      const second = reader.option()
      const keys = reader.argument() ?? ''
      const spans = this.#context.citation(citedItems(name, second ?? first ?? '', keys))
      if (spans) {
        flow.line.push(
          element('span', spans.map(({ text, bold, italic, small_caps, superscript }) =>
            element(superscript ? 'sup' : 'span', [text], {
              style: { ...(bold && { 'font-weight': 'bold' }), ...(italic && { 'font-style': 'italic' }), ...(small_caps && { 'font-variant-caps': 'small-caps' }) },
            }),
          ), { class: 'citation', style: this.#styleOf(scope) }),
        )
      } else {
        flow.line.push(element('span', [`(${keys.split(',').map((key) => key.trim()).join(', ')})`], {
          class: 'unknown-source',
          attributes: { title: t('Cette source est introuvable dans le fichier .bib') },
        }))
      }
      return
    }
    switch (name) {
      case '\\':
      case 'newline':
      case 'tabularnewline':
      case 'linebreak': {
        reader.star()
        flow.line.push({ gap: this.#length(reader.option()) })
        return
      }
      case 'par':
        this.#end(flow, scope)
        return
      case 'vspace':
      case 'vskip': {
        const starred = name === 'vspace'
        if (starred) reader.star()
        this.#space(flow, scope, this.#length(starred ? reader.argument() : reader.assignment()))
        return
      }
      case 'smallskip':
      case 'medskip':
      case 'bigskip':
        this.#space(flow, scope, `${{ smallskip: 3, medskip: 6, bigskip: 12 }[name] * PX_PER_PT}px`)
        return
      case 'vfill':
      case 'vfil':
      case 'vss':
        this.#space(flow, scope, 'fill')
        return
      case 'hspace':
      case 'hskip': {
        if (name === 'hspace') reader.star()
        const width = this.#length(name === 'hspace' ? reader.argument() : reader.assignment())
        if (width === 'fill') flow.line.push({ fill: 'space' })
        else if (width) flow.line.push(element('span', [], { style: { display: 'inline-block', 'margin-left': width } }))
        return
      }
      case 'fontsize': {
        const size = Number.parseFloat(reader.argument() ?? '')
        reader.argument()
        if (size > 0) scope.size = size * PX_PER_PT
        return
      }
      case 'color': {
        const model = reader.option()
        const value = reader.argument()
        scope.color = this.#color(value, model) ?? scope.color
        reader.swallowSpace()
        return
      }
      case 'textcolor': {
        const model = reader.option()
        const color = this.#color(reader.argument(), model)
        this.#phrase(flow, reader.argument() ?? '', { ...scope, color: color ?? scope.color })
        return
      }
      case 'emph':
        this.#phrase(flow, reader.argument() ?? '', { ...scope, italic: !scope.italic })
        return
      case 'textsuperscript':
      case 'textsubscript':
      case 'up':
      case 'fup':
        flow.line.push(element(name === 'textsubscript' ? 'sub' : 'sup', this.#inside(reader.argument() ?? '', { ...scope, size: this.#size('normalsize') })))
        return
      case 'enquote': {
        const isFrench = this.#context.isFrench
        this.#write(flow, scope, isFrench ? '«\u00a0' : '“')
        this.#phrase(flow, reader.argument() ?? '', scope)
        this.#write(flow, scope, isFrench ? '\u00a0»' : '”')
        return
      }
      case 'today':
        this.#write(flow, scope, new Date().toLocaleDateString(this.#context.isFrench ? 'fr-FR' : 'en-US', { dateStyle: 'long' }))
        return
      case 'href': {
        reader.argument()
        this.#phrase(flow, reader.argument() ?? '', scope)
        return
      }
      case 'url':
      case 'nolinkurl':
        this.#write(flow, { ...scope, family: 'mono' }, (reader.argument() ?? '').replace(/\\([%#&_~])/g, '$1'))
        return
      case 'path':
        this.#write(flow, { ...scope, family: 'mono' }, reader.argument() ?? '')
        return
      case 'ref':
      case 'eqref':
      case 'autoref':
      case 'cref':
      case 'Cref':
      case 'pageref': {
        reader.star()
        const label = reader.argument() ?? ''
        if (name === 'pageref') {
          // La pagination écrit le numéro.
          flow.line.push(element('span', ['…'], { attributes: { 'data-page-of': labelId(label) }, style: this.#styleOf(scope) }))
          return
        }
        const text = this.#context.reference(label, name)
        this.#write(flow, scope, text ?? '(renvoi sans cible)')
        return
      }
      case 'footnotemark':
        reader.option()
        flow.line.push(element('span', [element('span', [], { class: 'footnote-mark' })], { class: 'footnote' }))
        return
      case 'footnote':
      case 'footnotetext': {
        reader.option()
        const body = element('span', this.#inside(reader.argument() ?? '', this.scope), { class: 'footnote-body' })
        flow.line.push(
          name === 'footnote'
            ? element('span', [element('span', [], { class: 'footnote-mark' }), body], { class: 'footnote' })
            : element('span', [body], { class: 'note-only' }),
        )
        return
      }
      case 'fbox':
      case 'framebox':
      case 'makebox':
      case 'colorbox':
      case 'fcolorbox': {
        const isColored = name.endsWith('colorbox')
        const border = name === 'fcolorbox' ? this.#color(reader.argument()) : null
        const background = isColored ? this.#color(reader.argument()) : null
        const width = isColored || name === 'fbox' ? null : this.#length(reader.option())
        const align = width && { l: 'left', r: 'right', c: 'center' }[reader.option() ?? 'c']
        flow.line.push(
          this.#box(this.#inside(reader.argument() ?? '', scope), width, {
            'text-align': align || 'inherit',
            ...(name !== 'makebox' && { padding: `${3 * PX_PER_PT}px` }),
            ...(name === 'fbox' || name === 'framebox' || border ? { border: `0.5px solid ${border ?? 'currentColor'}` } : {}),
            ...(background && { background }),
          }),
        )
        return
      }
      case 'parbox': {
        const position = reader.option()
        reader.option()
        reader.option()
        const width = this.#length(reader.argument())
        flow.line.push(this.#box(this.#within(width, () => this.#inside(reader.argument() ?? '', { ...scope, align: 'justify' }, true)), width, { 'text-align': 'justify', ...this.#vertical(position) }))
        return
      }
      case 'raisebox': {
        const height = this.#length(reader.argument())
        reader.option()
        reader.option()
        flow.line.push(element('span', this.#inside(reader.argument() ?? '', scope), { style: { position: 'relative', ...(height && { bottom: height }) } }))
        return
      }
      case 'resizebox':
      case 'scalebox':
      case 'rotatebox':
      case 'adjustbox':
        reader.star()
        reader.argument()
        if (name === 'resizebox') reader.argument()
        else this.isExact = false
        this.#phrase(flow, reader.argument() ?? '', scope)
        return
      case 'rule': {
        const raise = this.#length(reader.option())
        const [width, height] = [this.#length(reader.argument()), this.#length(reader.argument())]
        flow.line.push(
          element('span', [], {
            class: 'rule',
            style: { width: width === 'fill' ? '100%' : (width ?? '0'), height: height ?? '0', background: scope.color ?? 'currentColor', ...(raise && { 'vertical-align': raise }) },
          }),
        )
        return
      }
      case 'hrule':
      case 'hline':
        this.#end(flow, scope)
        flow.blocks.push(element('div', [], { class: 'rule-line' }))
        return
      case 'includegraphics':
        reader.star()
        this.#picture(reader.option() ?? '', (reader.argument() ?? '').trim(), flow)
        return
      case 'caption':
      case 'captionof': {
        const kind = name === 'captionof' ? (reader.argument() === 'table' ? 'table' : 'figure') : flow.float
        const isNumbered = !reader.star()
        reader.option()
        this.#caption(reader.argument() ?? '', kind, isNumbered, scope, flow)
        return
      }
      case 'subcaption':
        this.#caption(reader.argument() ?? '', null, false, scope, flow, true)
        return
      case 'subfloat': {
        const caption = reader.option()
        const content = this.#inside(reader.argument() ?? '', scope)
        const inner: Flow = { ...newFlow(), blocks: content }
        if (caption !== null) this.#caption(caption, null, false, scope, inner, true)
        flow.line.push(this.#box(inner.blocks, null))
        return
      }
      case 'item':
        // Hors d'une liste, il n'y a rien à montrer.
        reader.option()
        return
      case 'maketitle':
        this.#titleBlock(flow, scope)
        return
      case 'title':
      case 'author':
      case 'date':
      case 'and':
      case 'thanks':
        if (name === 'and') flow.line.push({ gap: null })
        else reader.argument()
        return
      case 'input':
      case 'include':
      case 'subfile': {
        this.#end(flow, scope)
        flow.blocks.push(element('div', [t('Contenu du fichier « {name} », visible dans le PDF', { name: reader.argument() ?? '' })], { class: 'chip' }))
        return
      }
      case 'part':
      case 'chapter':
      case 'section':
      case 'subsection':
      case 'subsubsection':
      case 'paragraph':
      case 'subparagraph': {
        reader.star()
        reader.option()
        const title = reader.argument() ?? ''
        const isInline = name.endsWith('paragraph')
        if (isInline) {
          this.#end(flow, scope)
          this.#phrase(flow, title, { ...scope, bold: true })
          this.#write(flow, scope, '\u2003')
        } else {
          const size = this.#size(TITLES[name] ?? 'normalsize')
          this.#end(flow, scope)
          const own = { ...scope, bold: true, size, align: 'left' as const }
          this.run(title, own, flow)
          this.#end(flow, own)
        }
        return
      }
    }
    // Une commande inconnue : son contenu se lit quand même, et LaTeX dessinera le reste.
    this.isExact = false
    reader.star()
    reader.option()
    for (let text = reader.group(); text !== null; text = reader.group()) this.#phrase(flow, text, scope)
  }

  #titleBlock(flow: Flow, scope: Scope) {
    this.#end(flow, scope)
    const lines: [string, string][] = [
      ['title', 'LARGE'],
      ['subtitle', 'large'],
      ['author', 'large'],
      ['date', 'large'],
    ]
    const isPage = this.#context.hasTitlePage
    if (isPage) this.isFullPage = true
    this.#space(flow, scope, isPage ? 'fill' : '1.5em')
    for (const [name, size] of lines) {
      const text = this.#title.get(name) ?? (name === 'date' ? '\\today' : '')
      if (!text.trim()) continue
      const own: Scope = { ...scope, size: this.#size(size), align: 'center' }
      this.run(text, own, flow)
      this.#space(flow, own, '1em')
    }
    if (isPage) this.#space(flow, scope, 'fill')
  }

  #picture(settings: string, name: string, flow: Flow) {
    const picture = this.#context.pictures.get(name)
    if (!picture) {
      this.#sketch(flow)
      return
    }
    const given = options(settings)
    const width = this.#length(given.get('width') ?? null)
    const height = this.#length(given.get('height') ?? null)
    const scale = Number(given.get('scale')) || 1
    if (given.has('angle') || given.has('trim') || given.has('page')) this.isExact = false
    // Sans indication, LaTeX prend 72 points par pouce, donc un point par pixel.
    const natural = `${Number((picture.pixelWidth * scale * PX_PER_PT).toFixed(1))}px`
    flow.line.push(
      element('img', [], {
        attributes: { src: picture.src, alt: '' },
        style: height && !width ? { height } : { width: width ?? natural, ...(height && !given.has('keepaspectratio') && { height }) },
      }),
    )
  }

  #caption(text: string, kind: Flow['float'], isNumbered: boolean, scope: Scope, flow: Flow, isSub = !!flow.isSubfigure) {
    this.#end(flow, scope)
    const children = this.#inside(text, { ...this.scope, size: this.scope.size * 0.9 })
    if (isSub) {
      flow.blocks.push(element('figcaption', [`(${String.fromCharCode(97 + this.#subfigures++)}) `, ...children]))
      return
    }
    const number = kind && isNumbered ? this.#context.nextNumber(kind) : null
    flow.blocks.push(
      element('figcaption', children, { ...(number && { attributes: { 'data-number': `${this.#context.captionNames[kind!]} ${number}` } }) }),
    )
  }

  #environment(item: TexNode & { type: 'environment' }, source: string, scope: Scope, flow: Flow) {
    const name = item.name.replace(/\*$/, '')
    const isStarred = item.name.endsWith('*')
    const body = source.slice(item.bodyStart, item.bodyEnd)
    const reader = new Reader(item.children, source)
    /** Le contenu sur ses propres lignes. */
    const nested = (own: Scope, children = reader, float = flow.float): Painted[] => {
      const inner = newFlow(float)
      this.#read(children, own, inner)
      this.#end(inner, own)
      return inner.blocks
    }
    const block = (children: Painted[], className: string, style: Record<string, string> = {}) => {
      this.#end(flow, scope)
      flow.blocks.push(element('div', children, { class: className, style }))
    }
    if (name in SIZES) {
      this.#end(flow, scope)
      flow.blocks.push(...nested({ ...scope, size: this.#size(name) }))
      return
    }
    switch (name) {
      case 'center':
        return block(nested({ ...scope, align: 'center' }), 'spaced')
      case 'flushleft':
        return block(nested({ ...scope, align: 'left' }), 'spaced')
      case 'flushright':
        return block(nested({ ...scope, align: 'right' }), 'spaced')
      case 'quote':
      case 'quotation':
      case 'displayquote':
        return block(nested({ ...scope }), 'spaced quote')
      case 'abstract': {
        const title = this.#context.isFrench ? 'Résumé' : 'Abstract'
        const small = { ...scope, size: this.#size('small') }
        const size = { 'font-size': `${small.size}px` }
        return block([element('div', [title], { class: 'par', style: { ...size, 'text-align': 'center', 'font-weight': 'bold' } }), ...nested(small)], 'spaced quote')
      }
      case 'titlepage': {
        this.isFullPage = true
        this.#end(flow, scope)
        flow.blocks.push(...nested({ ...scope }))
        return
      }
      case 'minipage':
      case 'subfigure':
      case 'subtable':
      case 'subcaptionblock':
      case 'varwidth': {
        const position = reader.option()
        reader.option()
        reader.option()
        const width = this.#length(reader.argument())
        const inner: Flow = { ...newFlow(flow.float), isSubfigure: name.startsWith('sub') }
        const own: Scope = { ...scope, align: name.startsWith('sub') ? 'center' : 'justify', left: null, right: null }
        this.#within(width, () => {
          this.#read(reader, own, inner)
          this.#end(inner, own)
        })
        flow.line.push(this.#box(inner.blocks, width, { 'text-align': 'justify', ...this.#vertical(position) }))
        return
      }
      case 'figure':
      case 'table':
      case 'wrapfigure':
      case 'wraptable':
      case 'longtblr': {
        reader.option()
        if (name.startsWith('wrap')) {
          reader.argument()
          reader.option()
          reader.argument()
        }
        const kind = name.endsWith('figure') ? 'figure' : 'table'
        return block(nested({ ...scope }, reader, kind), 'float')
      }
      case 'tabular':
      case 'tabularx':
      case 'tabulary':
      case 'longtable':
      case 'array':
        this.#table(name, isStarred, reader, scope, flow)
        return
      case 'itemize':
      case 'enumerate':
      case 'description':
      case 'compactitem':
        this.#list(name, reader, scope, flow)
        return
      case 'thebibliography':
        reader.argument()
        this.#list('enumerate', reader, scope, flow, 'bibitem')
        return
      case 'tcolorbox':
      case 'mdframed':
      case 'framed':
      case 'shaded': {
        const given = options(reader.option() ?? '')
        const pick = (names: string[], fallback: string) => {
          const found = names.map((key) => given.get(key)).find(Boolean)
          return (found && resolveColor(found, this.#colors)) || fallback
        }
        const isColored = name === 'tcolorbox'
        const frame = pick(['colframe', 'linecolor'], isColored ? '#404040' : '#000000')
        const children = nested({ ...scope, align: 'justify' })
        const title = given.get('title') ?? given.get('frametitle')
        return block(
          [
            ...(title
              ? [element('div', this.#inside(title, scope), { class: 'par box-title', style: isColored ? { background: frame, color: pick(['coltitle'], '#ffffff') } : { 'font-weight': 'bold' } })]
              : []),
            element('div', children, { class: 'box-body' }),
          ],
          'framed-box',
          {
            'border-color': frame,
            background: pick(['colback', 'backgroundcolor'], isColored ? '#f2f2f2' : 'transparent'),
            ...(isColored && { 'border-radius': '4px' }),
          },
        )
      }
      case 'equation':
      case 'displaymath':
      case 'math':
        this.#math(body, name !== 'math', name === 'equation' && !isStarred ? this.#context.nextNumber('equation') : null, scope, flow)
        return
      case 'align':
      case 'gather':
      case 'multline':
      case 'flalign': {
        const rows = body.split('\\\\').filter((row) => row.trim())
        if (!isStarred && rows.length > 1) this.isExact = false
        const inner = name === 'align' || name === 'flalign' ? 'aligned' : 'gathered'
        this.#math(`\\begin{${inner}}${body}\\end{${inner}}`, true, isStarred ? null : this.#context.nextNumber('equation'), scope, flow)
        return
      }
      case 'spacing':
        reader.argument()
        flow.blocks.push(...nested({ ...scope }))
        return
      case 'landscape':
      case 'adjustwidth':
      case 'multicols':
      case 'sloppypar':
      case 'document':
      case 'samepage':
        if (name === 'multicols') reader.argument()
        if (name === 'adjustwidth') [reader.argument(), reader.argument()]
        this.#end(flow, scope)
        flow.blocks.push(...nested({ ...scope }))
        return
    }
    if (/^(tikz|pgf|axis|circuit|forest|chart|gantt)/.test(name)) {
      this.#sketch(flow)
      return
    }
    // Un environnement inconnu : son contenu se lit quand même.
    this.isExact = false
    reader.option()
    this.#end(flow, scope)
    flow.blocks.push(...nested({ ...scope }))
  }

  #list(name: string, reader: Reader, scope: Scope, flow: Flow, marker = 'item') {
    this.#end(flow, scope)
    reader.skipSpaces()
    const given = options(reader.option() ?? '')
    const entries: { label: string | null; items: TexNode[] }[] = []
    for (let item = reader.next(); item; item = reader.next()) {
      if (item.type === 'command' && item.name === marker) {
        entries.push({ label: reader.option(), items: [] })
        if (marker === 'bibitem') reader.argument()
      } else entries.at(-1)?.items.push(item)
    }
    const style = given.get('label') ?? ''
    const isTight = given.has('noitemsep') || given.has('nosep') || given.get('itemsep')?.startsWith('0')
    const letters = /\\alph/.test(style) ? 'lower-alpha' : /\\Alph/.test(style) ? 'upper-alpha' : /\\roman/.test(style) ? 'lower-roman' : /\\Roman/.test(style) ? 'upper-roman' : null
    const isDescription = name === 'description'
    const children = entries.map(({ label, items }) => {
      const inner = newFlow(flow.float)
      const own = { ...scope }
      if (label !== null) {
        this.#phrase(inner, label, { ...scope, bold: scope.bold || isDescription })
        this.#write(inner, scope, '\u2002')
      }
      this.#read(new Reader(items, reader.source), own, inner)
      this.#end(inner, own)
      const isBare = label !== null || isDescription
      return element('li', inner.blocks, { style: { ...(isBare && { 'list-style': 'none' }), ...(isTight && { margin: '0' }) } })
    })
    if (/\\(textbullet|--|ding)|--/.test(style) && name === 'itemize') this.isExact = this.isExact && /textbullet|--/.test(style)
    flow.blocks.push(
      element(name === 'enumerate' ? 'ol' : 'ul', children, {
        style: { ...(letters && { 'list-style-type': letters }), ...(name === 'itemize' && style.includes('--') && { 'list-style-type': "'– '" }) },
      }),
    )
  }

  /** `isClosed` si un filet ferme le tableau à droite. `isOpen…` si `@{}` retire l'espace au bord. */
  #columnsOf(spec: string): { columns: Column[]; isClosed: boolean; isOpenLeft: boolean; isOpenRight: boolean } {
    const columns: Column[] = []
    let source = spec
    for (let round = 0; round < 10; round++) {
      const next = source.replace(/\*\s*\{(\d{1,2})\}\s*\{((?:[^{}]|\{(?:[^{}]|\{[^{}]*\})*\})*)\}/g, (_, count, part) => part.repeat(Number(count)))
      if (next === source) break
      source = next
    }
    const reader = new Reader(tokenize(source), source)
    let before = ''
    let hasRule = false
    let isOpenLeft = false
    let isOpenRight = false
    const read = (reader: Reader, depth: number) => {
      const add = (align: Column['align'], width: string | null) => {
        columns.push({ align, width, before, after: '', hasRule })
        isOpenRight = false
        before = ''
        hasRule = false
      }
      for (let item = reader.next(); item; item = reader.next()) {
        if (item.type !== 'text') continue
        for (const letter of item.value) {
          const custom = this.#columns.get(letter)
          if (custom && depth < 5) {
            const values = Array.from({ length: custom.count }, () => reader.argument() ?? '')
            const body = custom.body.replace(/#(\d)/g, (_, index) => values[Number(index) - 1] ?? '')
            read(new Reader(tokenize(body), body), depth + 1)
          } else if (letter === '|') hasRule = true
          else if (letter === '>') before += reader.argument() ?? ''
          else if (letter === '<') {
            const after = reader.argument() ?? ''
            if (columns.length) columns.at(-1)!.after = after
          } else if (letter === '@' || letter === '!') {
            const isEmpty = !reader.argument()?.trim() && letter === '@'
            if (!columns.length) isOpenLeft = isEmpty
            isOpenRight = isEmpty
          }
          else if ('lcrSD'.includes(letter)) add(letter === 'l' ? 'left' : letter === 'r' ? 'right' : 'center', null)
          else if ('pmbwW'.includes(letter)) {
            const align = letter.toLowerCase() === 'w' ? reader.argument() : null
            add(align === 'c' ? 'center' : align === 'r' ? 'right' : 'justify', this.#length(reader.argument()))
          } else if ('XLCRJ'.includes(letter)) add({ L: 'left', C: 'center', R: 'right' }[letter] as Column['align'] ?? 'justify', 'X')
          else this.isExact = false
        }
      }
    }
    read(reader, 0)
    return { columns, isClosed: hasRule, isOpenLeft, isOpenRight }
  }

  #table(name: string, isStarred: boolean, reader: Reader, scope: Scope, flow: Flow) {
    const hasWidth = name === 'tabularx' || name === 'tabulary' || isStarred
    const total = hasWidth ? this.#length(reader.argument()) : null
    reader.option()
    const { columns, isClosed, isOpenLeft, isOpenRight } = this.#columnsOf(reader.argument() ?? '')
    const source = reader.source

    interface Row {
      cells: { start: number; end: number }[]
      /** Les filets au-dessus : leur épaisseur, et les colonnes qu'ils couvrent. */
      rules: { width: number; from: number; to: number; color: string | null; isAiry?: boolean }[]
      gap: string | null
      background: string | null
    }
    const newRow = (): Row => ({ cells: [], rules: [], gap: null, background: null })
    const rows: Row[] = [newRow()]
    let start: number | null = null
    let end = 0
    let ruleColor = scope.ruleColor
    let caption: string | null = null
    let isCaptionNumbered = true
    /** Un long tableau commence par ses en-têtes et ses pieds, que LaTeX répète. */
    let sectionStart = 0
    let foot: Row[] = []
    let headRules: Row['rules'] = []
    const close = () => {
      rows.at(-1)!.cells.push({ start: start ?? end, end: start === null ? end : end })
      start = null
    }
    const isEmpty = () => start === null && !rows.at(-1)!.cells.length
    for (let item = reader.next(); item; item = reader.next()) {
      const row = rows.at(-1)!
      if (item.type === 'text' && item.value === '&') {
        end = start === null ? item.start : end
        close()
        continue
      }
      if (item.type === 'command') {
        const command = item.name
        if (command === '\\' || command === 'tabularnewline') {
          if (isEmpty() && caption !== null && rows.length === 1) {
            // La légende d'un long tableau occupe une ligne à elle.
            reader.option()
            continue
          }
          if (start === null) end = item.start
          close()
          reader.star()
          const gap = this.#length(reader.option())
          rows.push({ ...newRow(), gap })
          continue
        }
        if (isEmpty()) {
          const thickness = { hline: 0.4, toprule: 0.96, midrule: 0.6, bottomrule: 0.96, specialrule: 0.6, Xhline: 0.8 }[command]
          if (thickness) {
            reader.option()
            if (command === 'Xhline') reader.argument()
            if (command === 'specialrule') [reader.argument(), reader.argument(), reader.argument()]
            row.rules.push({ width: thickness, from: 0, to: columns.length, color: ruleColor, isAiry: command.endsWith('rule') })
            continue
          }
          if (command === 'cmidrule' || command === 'cline') {
            reader.option()
            reader.parenthesis()
            const [from, to] = (reader.argument() ?? '').split('-').map(Number)
            if (from && to) row.rules.push({ width: 0.4, from: from - 1, to, color: ruleColor, isAiry: command === 'cmidrule' })
            continue
          }
          if (command === 'addlinespace') {
            row.gap = this.#length(reader.option()) ?? '0.5em'
            continue
          }
          if (command === 'arrayrulecolor') {
            reader.option()
            ruleColor = this.#color(reader.argument())
            continue
          }
          if (command === 'rowcolor') {
            const model = reader.option()
            row.background = this.#color(reader.argument(), model)
            reader.option()
            reader.option()
            continue
          }
          if (command === 'rowcolors') {
            reader.star()
            ;[reader.argument(), reader.argument(), reader.argument()]
            this.isExact = false
            continue
          }
          if (command === 'caption') {
            isCaptionNumbered = !reader.star()
            reader.option()
            caption = reader.argument()
            continue
          }
          if (command === 'endfirsthead' || command === 'endhead' || command === 'endfoot' || command === 'endlastfoot') {
            // Un seul en-tête suffit à l'écran, et le dernier pied va à la fin.
            const section = rows.splice(sectionStart)
            const { rules } = section.pop()!
            if (command === 'endlastfoot') foot = [...section, { ...newRow(), rules }]
            else if (!sectionStart) rows.push(...section)
            if (command !== 'endlastfoot' && !sectionStart) headRules = rules
            sectionStart = rows.length
            rows.push({ ...newRow(), rules: [...headRules] })
            continue
          }
          if (command === 'label' || command === 'noalign') {
            reader.argument()
            continue
          }
        }
      }
      if ((item.type === 'space' || item.type === 'comment' || item.type === 'parbreak') && start === null) continue
      start ??= item.start
      end = item.end
    }
    const last = rows.at(-1)!
    if (start !== null || last.cells.length) close()
    if (foot.length) {
      if (!last.cells.length) rows.pop()
      foot[0].rules.unshift(...(last.cells.length ? [] : last.rules))
      rows.push(...foot)
    }

    if (caption !== null) {
      this.#caption(caption, 'table', isCaptionNumbered, scope, flow)
    }
    const shares = columns.filter(({ width }) => width === 'X').length
    const own = { ...scope, left: null, right: null }
    const border = ({ width, color }: Row['rules'][number]) => `${Number((width * PX_PER_PT).toFixed(2))}px solid ${color ?? 'currentColor'}`
    /** `booktabs` écarte ses filets du texte. */
    const air = (row: Row, next: Row | undefined, under: Row['rules']) => {
      const isUnderRule = row.rules.some(({ isAiry }) => isAiry)
      const isOverRule = (under.length ? under : (next?.rules ?? [])).some(({ isAiry }) => isAiry)
      return {
        ...((isUnderRule || row.gap) && { '--space-above': `calc(${[...(isUnderRule ? ['0.65ex'] : []), ...(row.gap ? [row.gap] : [])].join(' + ')})` }),
        ...(isOverRule && { '--space-below': '0.4ex' }),
      }
    }
    const edges = (column: number, span: number) => ({
      ...(isOpenLeft && column === 0 && { 'padding-left': '0' }),
      ...(isOpenRight && column + span >= columns.length && { 'padding-right': '0' }),
    })
    /** Les colonnes que couvrent encore des cellules des lignes du dessus. */
    const covered = columns.map(() => 0)
    const drawn = rows.flatMap((row, index) => {
      const isLast = index === rows.length - 1
      if (isLast && !row.cells.length) return []
      const next = rows[index + 1]
      // Les filets écrits après la dernière ligne la ferment.
      const under = next && !next.cells.length && index + 1 === rows.length - 1 ? next.rules : []
      const cells: Painted[] = []
      let column = 0
      for (const { start, end } of row.cells) {
        if (column >= columns.length) break
        // Le fichier laisse vide la place d'une cellule qui descend de plus haut.
        if (covered[column] > 0) {
          covered[column++]--
          continue
        }
        let text = source.slice(start, end).trim()
        let span = 1
        let lines = 1
        let { align, before, after } = columns[column]
        let hasRule = columns[column].hasRule
        const cell = new Reader(tokenize(text), text)
        const first = cell.next()
        if (first?.type === 'command' && first.name === 'multicolumn') {
          span = Math.max(1, Number(cell.argument()) || 1)
          const [own] = this.#columnsOf(cell.argument() ?? 'l').columns
          if (own) ({ align, before, after, hasRule } = own)
          text = cell.argument() ?? ''
        }
        const inner = new Reader(tokenize(text), text)
        const second = inner.next()
        if (second?.type === 'command' && second.name === 'multirow') {
          inner.option()
          lines = Math.max(1, Math.abs(Number(inner.argument())) || 1)
          inner.option()
          inner.argument()
          inner.option()
          text = inner.argument() ?? ''
          for (let at = column; at < column + span; at++) covered[at] = lines - 1
        }
        let background = row.background
        text = text.replace(/\\cellcolor\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/g, (_, model, color) => {
          background = this.#color(color, model ?? null) ?? background
          return ''
        })
        const filled = /\\columncolor\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/.exec(before)?.[1]
        if (filled && !background) background = this.#color(filled)
        const content: Scope = { ...own, align }
        const children = this.#inside(`${before}{}${text}${after}`, content)
        // L'alignement peut venir de ce qui précède chaque cellule.
        const probe = { ...content }
        this.run(before, probe, newFlow())
        const rule = row.rules.find(({ from, to }) => from <= column && column < to)
        const closingRule = under.find(({ from, to }) => from <= column && column < to)
        cells.push(
          element('td', children, {
            attributes: { ...(span > 1 && { colspan: String(span) }), ...(lines > 1 && { rowspan: String(lines) }) },
            style: {
              'text-align': probe.align,
              ...(rule && { 'border-top': border(rule) }),
              ...(closingRule && { 'border-bottom': border(closingRule) }),
              ...(hasRule && { 'border-left': '0.5px solid' }),
              ...(isClosed && column + span >= columns.length && { 'border-right': '0.5px solid' }),
              ...(background && { background }),
              ...air(row, next, under),
              ...edges(column, span),
              ...(lines > 1 && { 'vertical-align': 'middle' }),
            },
          }),
        )
        column += span
      }
      while (column < columns.length) {
        if (covered[column] > 0) covered[column]--
        else {
          const rule = row.rules.find(({ from, to }) => from <= column && column < to)
          const closingRule = under.find(({ from, to }) => from <= column && column < to)
          cells.push(element('td', [], { style: { ...air(row, next, under), ...edges(column, 1), ...(rule && { 'border-top': border(rule) }), ...(closingRule && { 'border-bottom': border(closingRule) }), ...(row.background && { background: row.background }) } }))
        }
        column++
      }
      return [element('tr', cells)]
    })
    // La largeur que se partagent les colonnes « X », quand celle des autres est connue.
    const room = total && total !== 'fill' ? Number.parseFloat(total) : this.#width
    const taken = columns.reduce((sum, { width }) => sum + (width === 'X' ? 0 : width?.endsWith('px') ? Number.parseFloat(width) : Number.NaN), 0)
    const gaps = TABCOLSEP * (2 * columns.length - Number(isOpenLeft) - Number(isOpenRight))
    const share = (room - taken - gaps) / shares
    // Une ligne invisible donne leur largeur aux colonnes.
    const sizes = element('tr', columns.map(({ width }, column) =>
      element('td', [], { style: { ...edges(column, 1), ...(width === 'X' ? { width: share > 0 ? `${Number(share.toFixed(2))}px` : `${Number((100 / shares).toFixed(2))}%` } : width && width !== 'fill' ? { width, 'min-width': width } : {}) } }),
    ), { class: 'sizes' })
    const table = element('table', [sizes, ...drawn], {
      style: {
        ...(total && { width: total === 'fill' || Math.abs(Number.parseFloat(total) - this.#width) < 1 ? '100%' : total }),
        '--stretch': String(scope.stretch),
        ...this.#styleOf(scope),
      },
    })
    if (name === 'longtable') {
      this.#end(flow, scope)
      flow.blocks.push(element('div', [table], { class: 'spaced', style: { 'text-align': 'center' } }))
    } else flow.line.push(table)
  }
}

/** Lit des morceaux de LaTeX dans l'ordre, avec les arguments des commandes. */
class Reader {
  #index = 0
  readonly #items: TexNode[]
  constructor(
    items: TexNode[],
    readonly source: string,
  ) {
    this.#items = [...items]
  }

  get #current(): TexNode | undefined {
    return this.#items[this.#index]
  }
  next(): TexNode | undefined {
    return this.#items[this.#index++]
  }
  textOf({ start, end }: TexNode) {
    return this.source.slice(start, end)
  }
  skipSpaces() {
    while (this.#current && /^(space|comment|parbreak)$/.test(this.#current.type)) this.#index++
  }
  /** Après un nom fait de lettres, LaTeX ignore l'espace, et `{}` ne sert qu'à la garder. */
  swallowSpace() {
    const current = this.#current
    if (current?.type === 'space' || (current?.type === 'group' && !current.children.length)) this.#index++
  }
  #isText(value: string) {
    const current = this.#current
    return current?.type === 'text' && current.value === value
  }
  star(): boolean {
    const found = this.#isText('*')
    if (found) this.#index++
    return found
  }
  group(): string | null {
    const from = this.#index
    this.skipSpaces()
    const current = this.#current
    if (current?.type === 'group') {
      this.#index++
      return this.source.slice(current.start + 1, current.end - 1)
    }
    this.#index = from
    return null
  }
  /** Un groupe, une commande ou une seule lettre. */
  argument(): string | null {
    const group = this.group()
    if (group !== null) return group
    const from = this.#index
    this.skipSpaces()
    const current = this.#current
    if (current?.type === 'command' || current?.type === 'math') {
      this.#index++
      return this.textOf(current)
    }
    if (current?.type === 'text') {
      const [letter] = current.value
      this.#cut(current.start + letter.length)
      return letter
    }
    this.#index = from
    return null
  }
  option(): string | null {
    const from = this.#index
    this.skipSpaces()
    if (this.#isText('[')) {
      const start = this.#current!.end
      for (let index = this.#index + 1; index < this.#items.length; index++) {
        const item = this.#items[index]
        if (item.type === 'text' && item.value === ']') {
          this.#index = index + 1
          return this.source.slice(start, item.start)
        }
      }
    }
    this.#index = from
    return null
  }
  /** « (lr) », après un filet partiel. */
  parenthesis() {
    const current = this.#current
    const [found] = (current?.type === 'text' && /^\([^()]*\)/.exec(current.value)) || []
    if (found) this.#cut(current!.start + found.length)
  }
  /** Ce qui suit « \leftskip= » : une longueur ou un nombre. */
  assignment(): string | null {
    const current = this.#current
    if (!current) return null
    const [found, value] =
      /^\s*=?\s*(-?[\d.]*\s*(?:pt|bp|mm|cm|in|em|ex|pc|sp|\\(?!relax)[a-zA-Z]+)(?:\s+(?:plus|minus)\s*[\d.]+\s*[a-z]+)*|-?[\d.]+)/.exec(this.source.slice(current.start, current.start + 120)) ?? []
    if (!found) return null
    this.#cut(current.start + found.length)
    this.swallowSpace()
    return value
  }
  /** Avance jusqu'à cet endroit du texte, même au milieu d'un mot. */
  #cut(position: number) {
    while (this.#current && this.#current.end <= position) this.#index++
    const current = this.#current
    if (current?.type === 'text' && current.start < position) {
      this.#items[this.#index] = { ...current, value: current.value.slice(position - current.start), start: position }
    }
  }
}

/** Dessine un passage comme le ferait LaTeX, autant que possible. `null` si on ne sait pas le lire. */
export function paint(latex: string, context: PaintContext, isInline = false): Painting | null {
  try {
    const { latex: source, definitions } = expand(latex, context.definitions)
    const painter = new Painter(context, definitions)
    const flow = newFlow()
    const { scope } = painter
    painter.run(source, scope, flow)
    return { children: painter.finish(flow, scope, isInline), isExact: painter.isExact, isFullPage: painter.isFullPage }
  } catch (error) {
    if (!(error instanceof TexError || error instanceof RangeError)) throw error
    // Une commande de l'auteur peut être illisible hors de LaTeX : le reste du passage se lit sans elle.
    const { commands, environments } = context.definitions
    if (!commands.size && !environments.size) return null
    const painting = paint(latex, { ...context, definitions: { ...context.definitions, commands: new Map(), environments: new Map() } }, isInline)
    return painting && { ...painting, isExact: false }
    throw error
  }
}

/** Ce qui se lit d'une commande, sans connaître le reste du document. */
export function inlineText(latex: string, settings: Pick<PaintContext, 'definitions' | 'pictures' | 'isFrench'>): string {
  const painting = paint(latex, { ...settings, fontSize: 10, textWidth: 0, textHeight: 0, captionNames: { figure: '', table: '' }, nextNumber: () => '', reference: () => '…', citation: () => [] }, true)
  return painting ? paintedText(painting.children) : ''
}

/** Ce qui se lit, pour le plan et les recherches. */
export const paintedText = (painted: Painted[]): string =>
  painted.map((part) => (typeof part === 'string' ? part : 'math' in part ? '' : part.class?.startsWith('footnote') ? '' : paintedText(part.children))).join('')

export function toDom(painted: Painted): globalThis.Node {
  if (typeof painted === 'string') return document.createTextNode(painted)
  if ('math' in painted) {
    const formula = document.createElement('span')
    formula.innerHTML = mathMarkup(painted.math)
    return formula
  }
  const dom = document.createElement(painted.tag)
  if (painted.class) dom.className = painted.class
  for (const [name, value] of Object.entries(painted.style ?? {})) dom.style.setProperty(name, value)
  for (const [name, value] of Object.entries(painted.attributes ?? {})) dom.setAttribute(name, value)
  dom.append(...painted.children.map(toDom))
  return dom
}
