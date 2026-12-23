import { t } from '../i18n/index.svelte'
import { DOMParser, Fragment, Schema, type Node, type DOMOutputSpec, type MarkSpec, type NodeSpec } from 'prosemirror-model'

import type { CrossReferenceForm } from './targets'
import { checkBands, DEFAULT_BANDS } from './bands'
import { IMAGE_SOURCE } from './image'
import { mathError } from './math'
import type { ListKind } from './outline'
import type { CitedItem } from './references'
import { checkCitationStyle, checkSources } from './sources'
import { checkSheet, DEFAULT_SHEET } from './sheet'
import { checkTitlePage } from './title-page'
import { isSafeUrl } from './url'
import { DEFAULT_FONT, FONTS, isFont, PX_PER_PT } from './typography'

export type Align = 'justify' | 'left' | 'center'
/** Alignement d'une image ou d'une cellule. */
export type SideAlign = 'left' | 'center' | 'right'
export type EquationAlign = 'left' | 'center'
/** Filets : seulement en haut, sous l'en-tête et en bas, l'usage dans les publications. */
export type TableBorders = 'rules' | 'grid' | 'none'

const align = {
  default: 'justify',
  validate: (value: unknown) => {
    if (value !== 'justify' && value !== 'left' && value !== 'center') throw new RangeError('Alignement inconnu')
  },
}

const sideAlign = (initial: SideAlign) => ({
  default: initial,
  validate: (value: unknown) => {
    if (value !== 'left' && value !== 'center' && value !== 'right') throw new RangeError('Alignement inconnu')
  },
})

function checkFont(value: unknown) {
  if (!isFont(value)) throw new RangeError('Police inconnue')
}

function checkImage(value: unknown) {
  if (typeof value !== 'string' || !IMAGE_SOURCE.test(value)) throw new RangeError('Image illisible')
}

function checkMath(value: unknown) {
  if (typeof value !== 'string' || !value.trim() || mathError(value)) throw new RangeError('Équation incorrecte')
}

const math = { validate: checkMath }

/** Le nom par lequel les renvois désignent un titre, une figure, un tableau ou une équation. */
const ID = /^[a-z0-9]{1,32}$/
const id = {
  default: null,
  validate: (value: unknown) => {
    if (value !== null && (typeof value !== 'string' || !ID.test(value))) throw new RangeError('Nom de cible incorrect')
  },
}
const parseId = ({ dataset }: HTMLElement) => (ID.test(dataset.id ?? '') ? dataset.id : null)
const idAttribute = ({ attrs }: Node) => (attrs.id ? { 'data-id': attrs.id } : {})

const FORMS: CrossReferenceForm[] = ['label', 'number', 'page', 'title']

function checkForm(value: unknown) {
  if (!FORMS.includes(value as CrossReferenceForm)) throw new RangeError('Renvoi incorrect')
}

/** Relit une équation copiée depuis l'éditeur. */
function parseEquation(dom: HTMLElement) {
  const { dataset } = dom
  const latex = dataset.latex ?? ''
  if (!latex.trim() || mathError(latex)) return false
  return { latex, align: dataset.align === 'left' ? 'left' : 'center', numbered: dataset.numbered !== 'false', id: parseId(dom) }
}

function checkCitation(value: unknown) {
  const isItem = (item: unknown) => {
    const { key, page } = (item ?? {}) as Partial<CitedItem>
    return typeof key === 'string' && !!key && typeof page === 'string'
  }
  if (!Array.isArray(value) || !value.length || !value.every(isItem)) throw new RangeError('Citation incorrecte')
}

/** Relit une citation copiée depuis l'éditeur. */
function parseCitation({ dataset }: HTMLElement) {
  try {
    const items = (JSON.parse(dataset.citation ?? '') as CitedItem[]).map(({ key, page, prose }) => ({ key, page, ...(prose === true && { prose }) }))
    checkCitation(items)
    return { items }
  } catch {
    return false
  }
}

function checkPositive(value: unknown) {
  if (typeof value !== 'number' || !(value > 0)) throw new RangeError('Dimension incorrecte')
}

function checkPercent(value: unknown) {
  checkPositive(value)
  if ((value as number) > 100) throw new RangeError('Largeur incorrecte')
}

/** Au-delà, les images deviennent trop petites pour être lisibles. */
export const MAX_COLUMNS = 4

/** Relit une figure copiée depuis l'éditeur ; les autres pages web n'ont pas ces attributs. */
function parseFigure(dom: HTMLElement) {
  const src = dom.querySelector('img')?.getAttribute('src') ?? ''
  const [pixelWidth, pixelHeight] = (dom.dataset.pixels ?? '').split(' ').map(Number)
  const width = Number(dom.dataset.width)
  if (!IMAGE_SOURCE.test(src) || !(pixelWidth > 0 && pixelHeight > 0 && width > 0 && width <= 100)) return false
  const { align, numbered } = dom.dataset
  return {
    src,
    pixelWidth,
    pixelHeight,
    width,
    align: align === 'left' || align === 'right' ? align : 'center',
    numbered: numbered !== 'false',
    id: parseId(dom),
  }
}

function parseAlign(dom: HTMLElement): Align {
  const value = dom.dataset.align ?? dom.style.textAlign
  return value === 'left' || value === 'center' ? value : 'justify'
}

function checkBorders(value: unknown) {
  if (value !== 'rules' && value !== 'grid' && value !== 'none') throw new RangeError('Bordures inconnues')
}

const LIST_KINDS: ListKind[] = ['headings', 'figures', 'tables']

function checkListKind(value: unknown) {
  if (!LIST_KINDS.includes(value as ListKind)) throw new RangeError('Table inconnue')
}

function checkDepth(value: unknown) {
  if (value !== 1 && value !== 2 && value !== 3) throw new RangeError('Niveau de titre incorrect')
}

/** Relit une table des matières ou une liste copiée depuis l'éditeur. */
function parseContents({ dataset }: HTMLElement) {
  const depth = Number(dataset.depth)
  if (!LIST_KINDS.includes(dataset.contents as ListKind)) return false
  return { kind: dataset.contents, depth: depth === 1 || depth === 2 ? depth : 3 }
}

/** prosemirror-tables sait fusionner des cellules ; l'application ne le propose pas encore. */
function checkSpan(value: unknown) {
  if (value !== 1) throw new RangeError('Cellules fusionnées')
}

function checkColumnWidth(value: unknown) {
  if (value === null) return
  if (!Array.isArray(value) || value.length !== 1) throw new RangeError('Largeur de colonne incorrecte')
  checkPositive(value[0])
}

/** Relit un tableau copié depuis l'éditeur. */
function parseTableFigure(dom: HTMLElement) {
  const { dataset } = dom
  const width = Number(dataset.width)
  return {
    width: width > 0 && width <= 100 ? width : 100,
    borders: dataset.borders === 'grid' || dataset.borders === 'none' ? dataset.borders : 'rules',
    header: dataset.header !== 'false',
    numbered: dataset.numbered !== 'false',
    id: parseId(dom),
  }
}

/** Le contenu d'un tableau collé depuis une page web, Word ou Excel : une légende vide et des cellules. */
function parseForeignTable(dom: globalThis.Node, schema: Schema): Fragment {
  const parser = DOMParser.fromSchema(schema)
  const { caption, table, table_row, table_cell } = schema.nodes
  const rows = [...(dom as HTMLTableElement).rows].map((row) =>
    [...row.cells].map((source) => {
      const cell = source.cloneNode(true) as HTMLElement
      // Une cellule ne contient que du texte : ses paragraphes deviennent des lignes.
      for (const block of cell.querySelectorAll('p, div, li')) if (block.nextElementSibling) block.append(document.createElement('br'))
      return parser.parse(cell, { topNode: table_cell.create({ align: parseSide(source) }) })
    }),
  )
  const columns = Math.max(1, ...rows.map((row) => row.length))
  const filled = (rows.length ? rows : [[]]).map((row) =>
    table_row.create(null, [...row, ...Array.from({ length: columns - row.length }, () => table_cell.create())]),
  )
  return Fragment.from([caption.create(), table.create(null, filled)])
}

function parseSide(dom: HTMLElement): SideAlign {
  const value = dom.dataset.align ?? (dom.style.textAlign || dom.getAttribute('align'))
  return value === 'center' || value === 'right' ? value : 'left'
}

/** Ce qu'un document peut contenir. Le LaTeX sera produit à partir de cet arbre. */
const nodes = {
  doc: {
    content: '(block | part_edge)+',
    attrs: {
      font: { default: DEFAULT_FONT, validate: checkFont },
      fontSize: { default: 12, validate: 'number' },
      lineSpacing: { default: 1.5, validate: 'number' },
      /** Tout ce que l'auteur peut citer. Le document se suffit à lui-même. */
      sources: { default: [], validate: checkSources },
      /** Pour les mots que LaTeX écrit lui-même, les coupures et l'orthographe. L'interface a la sienne. */
      language: {
        default: 'fr',
        validate: (value: unknown) => {
          if (value !== 'fr' && value !== 'en') throw new RangeError('Langue inconnue')
        },
      },
      citationStyle: { default: 'apa', validate: checkCitationStyle },
      /** Le premier niveau de titre est un chapitre. Faux dans un article écrit en LaTeX. */
      hasChapters: { default: true, validate: 'boolean' },
      /** Le modèle dont le document est parti. Un nom inconnu vient d'une autre version de l'application. */
      template: {
        default: null,
        validate: (value: unknown) => {
          if (value !== null && (typeof value !== 'string' || value.length > 40)) throw new RangeError('Modèle incorrect')
        },
      },
      /** Le format, les marges et l'orientation de la feuille. */
      sheet: { default: DEFAULT_SHEET, validate: checkSheet },
      /** L'en-tête et le pied de page, sauf sur la page de garde. */
      bands: { default: DEFAULT_BANDS, validate: checkBands },
      /** La mise en page d'un fichier `.tex` écrit ailleurs, d'après ses propres réglages. Elle ne s'enregistre pas. */
      layout: {
        default: null,
        validate: (value: unknown) => {
          if (value !== null && typeof value !== 'object') throw new RangeError('Mise en page incorrecte')
        },
      },
      /** La page de garde, avant le texte. Elle se modifie dans son assistant. */
      titlePage: { default: null, validate: checkTitlePage },
    },
  },
  paragraph: {
    content: '(inline | footnote)*',
    group: 'block',
    attrs: { align },
    parseDOM: [{ tag: 'p', getAttrs: (dom) => ({ align: parseAlign(dom) }) }],
    toDOM: (node): DOMOutputSpec => ['p', { 'data-align': node.attrs.align }, 0],
  },
  /** Titre 1 = chapitre, Titre 2 = section, Titre 3 = sous-section. */
  heading: {
    content: '(inline | footnote)*',
    group: 'block',
    defining: true,
    attrs: { level: { default: 1, validate: 'number' }, numbered: { default: true, validate: 'boolean' }, id },
    parseDOM: [1, 2, 3].map((level) => ({
      tag: `h${level}`,
      getAttrs: (dom: HTMLElement) => ({ level, numbered: dom.dataset.numbered !== 'false', id: parseId(dom) }),
    })),
    toDOM: (node): DOMOutputSpec => [
      `h${node.attrs.level}`,
      { 'data-numbered': String(node.attrs.numbered), ...idAttribute(node) },
      0,
    ],
  },
  /** Saut de page demandé par l'auteur. Les autres sont calculés à l'affichage. */
  page_break: {
    group: 'block',
    atom: true,
    parseDOM: [{ tag: 'div[data-page-break]' }],
    toDOM: (): DOMOutputSpec => ['div', { 'data-page-break': '', class: 'page-break' }, t('Saut de page')],
  },
  /** Le début ou la fin d'un chapitre gardé dans son propre fichier. Il ne prend pas de place dans la page. */
  part_edge: {
    atom: true,
    selectable: false,
    attrs: {
      number: { validate: 'number' },
      path: { validate: 'string' },
      isStart: { validate: 'boolean' },
      /** `\include` commence toujours une page. */
      isInclude: { default: false, validate: 'boolean' },
    },
    toDOM: ({ attrs }): DOMOutputSpec => [
      'div',
      { class: 'part-edge', contenteditable: 'false', ...(attrs.isStart && { title: t('Ce chapitre est enregistré dans « {name} »', { name: attrs.path }) }) },
      ...(attrs.isStart ? [['span', {}, attrs.path.split('/').at(-1)]] : []),
    ],
  },
  /** Une équation sur sa propre ligne, écrite en LaTeX par l'éditeur d'équation. */
  equation: {
    group: 'block',
    atom: true,
    attrs: {
      latex: math,
      align: {
        default: 'center',
        validate: (value: unknown) => {
          if (value !== 'left' && value !== 'center') throw new RangeError('Alignement inconnu')
        },
      },
      numbered: { default: true, validate: 'boolean' },
      id,
    },
    parseDOM: [{ tag: 'div[data-latex]', getAttrs: parseEquation }],
    toDOM: (node): DOMOutputSpec => [
      'div',
      {
        'data-latex': node.attrs.latex,
        'data-align': node.attrs.align,
        'data-numbered': String(node.attrs.numbered),
        ...idAttribute(node),
      },
      node.attrs.latex,
    ],
  },
  /** Une équation dans une phrase. */
  inline_equation: {
    inline: true,
    group: 'inline',
    atom: true,
    attrs: { latex: math },
    leafText: (node) => node.attrs.latex,
    parseDOM: [{ tag: 'span[data-latex]', getAttrs: parseEquation }],
    toDOM: ({ attrs: { latex } }): DOMOutputSpec => ['span', { 'data-latex': latex }, latex],
  },
  /** Du LaTeX que l'éditeur ne sait pas montrer autrement. Il se modifie comme du code, dans la page. */
  latex_block: {
    content: 'text*',
    /** `\maketitle` prend toute une page dans un rapport ou un livre. */
    attrs: { isTitlePage: { default: false, validate: 'boolean' } },
    marks: '',
    group: 'block',
    code: true,
    defining: true,
    parseDOM: [{ tag: 'pre[data-latex-code]', preserveWhitespace: 'full' }],
    toDOM: (): DOMOutputSpec => ['pre', { 'data-latex-code': '', spellcheck: 'false' }, 0],
  },
  /** Une commande LaTeX inconnue, dans une phrase. */
  latex_inline: {
    inline: true,
    group: 'inline',
    atom: true,
    attrs: {
      latex: { validate: 'string' },
      /** Ce qui s'en lit, pour le plan du document. */
      text: { default: '', validate: 'string' },
    },
    leafText: (node) => node.attrs.text,
    parseDOM: [{ tag: 'code[data-latex-code]', getAttrs: (dom) => ({ latex: dom.textContent ?? '' }) }],
    toDOM: ({ attrs: { latex } }): DOMOutputSpec => ['code', { 'data-latex-code': '' }, latex],
  },
  /** Un appel de citation, comme « (Lamport, 1994) ». Son texte dépend du style de citation. */
  citation: {
    inline: true,
    group: 'inline',
    atom: true,
    attrs: { items: { validate: checkCitation } },
    parseDOM: [{ tag: 'span[data-citation]', getAttrs: parseCitation }],
    toDOM: ({ attrs: { items } }): DOMOutputSpec => [
      'span',
      { 'data-citation': JSON.stringify(items) },
      `(${(items as CitedItem[]).map(({ key }) => key).join(' ; ')})`,
    ],
  },
  /** Un renvoi, comme « figure 2.1 ». Son texte suit sa cible. */
  cross_reference: {
    inline: true,
    group: 'inline',
    atom: true,
    attrs: {
      target: {
        validate: (value: unknown) => {
          if (typeof value !== 'string' || !ID.test(value)) throw new RangeError('Renvoi incorrect')
        },
      },
      form: { default: 'label', validate: checkForm },
    },
    parseDOM: [
      {
        tag: 'span[data-target]',
        getAttrs: ({ dataset: { target = '', form } }) =>
          ID.test(target) && FORMS.includes(form as CrossReferenceForm) ? { target, form } : false,
      },
    ],
    toDOM: ({ attrs: { target, form } }): DOMOutputSpec => ['span', { 'data-target': target, 'data-form': form }, '(renvoi)'],
  },
  /** La liste des sources citées, tenue à jour par l'application. Son titre est un titre ordinaire. */
  bibliography: {
    group: 'block',
    atom: true,
    /** Le titre que LaTeX écrit de lui-même dans un fichier `.tex`. Sinon, c'est un titre ordinaire. */
    attrs: { title: { default: '', validate: 'string' } },
    parseDOM: [{ tag: 'div[data-bibliography]' }],
    toDOM: (): DOMOutputSpec => ['div', { 'data-bibliography': '' }],
  },
  /** Une table des matières, ou la liste des figures ou des tableaux. Son titre est un titre ordinaire. */
  contents: {
    group: 'block',
    atom: true,
    attrs: {
      kind: { validate: checkListKind },
      /** Dernier niveau de titre montré par une table des matières. */
      depth: { default: 3, validate: checkDepth },
      /** Le titre que LaTeX écrit de lui-même dans un fichier `.tex`. Sinon, c'est un titre ordinaire. */
      title: { default: '', validate: 'string' },
    },
    parseDOM: [{ tag: 'div[data-contents]', getAttrs: parseContents }],
    toDOM: ({ attrs: { kind, depth } }): DOMOutputSpec => ['div', { 'data-contents': kind, 'data-depth': depth }],
  },
  /**
   * Une note de bas de page, placée dans la phrase à l'endroit de son appel. Elle n'est pas du groupe
   * `inline` : LaTeX n'accepte pas de note dans une légende, un tableau ou une autre note.
   */
  footnote: {
    inline: true,
    content: 'inline*',
    isolating: true,
    parseDOM: [{ tag: 'span[data-footnote]' }],
    toDOM: (): DOMOutputSpec => ['span', { 'data-footnote': '' }, 0],
  },
  /** Une image et sa légende. L'image est dans le document, qui se suffit à lui-même. */
  figure: {
    content: 'caption',
    group: 'block',
    isolating: true,
    attrs: {
      src: { validate: checkImage },
      pixelWidth: { validate: checkPositive },
      pixelHeight: { validate: checkPositive },
      /** En pour cent de la largeur du texte. */
      width: { default: 100, validate: checkPercent },
      align: sideAlign('center'),
      numbered: { default: true, validate: 'boolean' },
      id,
    },
    parseDOM: [{ tag: 'figure', getAttrs: parseFigure }],
    toDOM: (node): DOMOutputSpec => {
      const { src, pixelWidth, pixelHeight, width, align, numbered } = node.attrs
      return [
        'figure',
        {
          'data-width': width,
          'data-align': align,
          'data-numbered': String(numbered),
          'data-pixels': `${pixelWidth} ${pixelHeight}`,
          ...idAttribute(node),
        },
        ['img', { src, alt: '', contenteditable: 'false', style: `--share: ${width / 100}; --ratio: ${pixelHeight / pixelWidth}; aspect-ratio: ${pixelWidth} / ${pixelHeight}` }],
        ['div', 0],
      ]
    },
  },
  /** Des figures côte à côte, en colonnes de même largeur. */
  figure_row: {
    // Une rangée vidée ou réduite à une image est défaite par `figureRows`.
    content: `figure{0,${MAX_COLUMNS}}`,
    group: 'block',
    isolating: true,
    parseDOM: [{ tag: 'div[data-figure-row]' }],
    toDOM: (): DOMOutputSpec => ['div', { 'data-figure-row': '', class: 'figure-row' }, 0],
  },
  caption: {
    content: 'inline*',
    parseDOM: [{ tag: 'figcaption' }],
    toDOM: (): DOMOutputSpec => ['figcaption', 0],
  },
  /** Un tableau et sa légende, placée au-dessus selon l'usage. */
  table_figure: {
    content: 'caption table',
    group: 'block',
    isolating: true,
    attrs: {
      /** En pour cent de la largeur du texte. */
      width: { default: 100, validate: checkPercent },
      borders: { default: 'rules', validate: checkBorders },
      /** La première ligne porte les titres des colonnes. */
      header: { default: true, validate: 'boolean' },
      numbered: { default: true, validate: 'boolean' },
      id,
    },
    parseDOM: [
      { tag: 'div[data-table]', getAttrs: parseTableFigure },
      { tag: 'table', getContent: parseForeignTable },
    ],
    toDOM: (node): DOMOutputSpec => [
      'div',
      {
        'data-table': '',
        'data-width': node.attrs.width,
        'data-borders': node.attrs.borders,
        'data-header': String(node.attrs.header),
        'data-numbered': String(node.attrs.numbered),
        ...idAttribute(node),
        class: 'table-figure',
        style: `--table-width: ${node.attrs.width}%`,
      },
      0,
    ],
  },
  table: {
    content: 'table_row+',
    tableRole: 'table',
    isolating: true,
    selectable: false,
    parseDOM: [{ tag: 'table', context: 'table_figure/', priority: 60 }],
    toDOM: (): DOMOutputSpec => ['table', ['tbody', 0]],
  },
  table_row: {
    content: 'table_cell+',
    tableRole: 'row',
    selectable: false,
    parseDOM: [{ tag: 'tr' }],
    toDOM: (): DOMOutputSpec => ['tr', 0],
  },
  table_cell: {
    content: 'inline*',
    tableRole: 'cell',
    isolating: true,
    selectable: false,
    attrs: {
      colspan: { default: 1, validate: checkSpan },
      rowspan: { default: 1, validate: checkSpan },
      /** Largeur relative de la colonne, dans un tableau comme le veut prosemirror-tables. */
      colwidth: { default: null, validate: checkColumnWidth },
      align: sideAlign('left'),
    },
    parseDOM: [
      {
        tag: 'td, th',
        getAttrs: (dom) => {
          const width = Number(dom.dataset.colwidth)
          return { align: parseSide(dom), colwidth: width > 0 ? [width] : null }
        },
      },
    ],
    toDOM: ({ attrs: { align, colwidth } }): DOMOutputSpec => [
      'td',
      { 'data-align': align, ...(colwidth && { 'data-colwidth': colwidth[0] }) },
      0,
    ],
  },
  blockquote: {
    content: 'paragraph+',
    group: 'block',
    defining: true,
    parseDOM: [{ tag: 'blockquote' }],
    toDOM: (): DOMOutputSpec => ['blockquote', 0],
  },
  bullet_list: {
    content: 'list_item+',
    group: 'block',
    parseDOM: [{ tag: 'ul' }],
    toDOM: (): DOMOutputSpec => ['ul', 0],
  },
  ordered_list: {
    content: 'list_item+',
    group: 'block',
    parseDOM: [{ tag: 'ol' }],
    toDOM: (): DOMOutputSpec => ['ol', 0],
  },
  list_item: {
    content: 'paragraph (paragraph | bullet_list | ordered_list)*',
    defining: true,
    parseDOM: [{ tag: 'li' }],
    toDOM: (): DOMOutputSpec => ['li', 0],
  },
  text: { group: 'inline' },
  hard_break: {
    inline: true,
    group: 'inline',
    selectable: false,
    parseDOM: [{ tag: 'br' }],
    toDOM: (): DOMOutputSpec => ['br'],
  },
} satisfies Record<string, NodeSpec>

const marks = {
  /** Un lien vers une page web ou une adresse de courriel. */
  link: {
    attrs: {
      href: {
        validate: (value: unknown) => {
          if (!isSafeUrl(value)) throw new RangeError('Lien incorrect')
        },
      },
    },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (dom: HTMLElement) => {
          const href = dom.getAttribute('href')
          return isSafeUrl(href) ? { href } : false
        },
      },
    ],
    toDOM: (mark): DOMOutputSpec => ['a', { href: mark.attrs.href }, 0],
  },
  strong: {
    parseDOM: [
      { tag: 'strong' },
      // Google Docs enveloppe tout ce qu'il copie dans un <b> de graisse normale.
      { tag: 'b', getAttrs: (dom: HTMLElement) => (dom.style.fontWeight === 'normal' ? false : null) },
      { style: 'font-weight', getAttrs: (value: string) => (/^(bold(er)?|[6-9]\d{2})$/.test(value) ? null : false) },
    ],
    toDOM: (): DOMOutputSpec => ['strong', 0],
  },
  em: {
    parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }],
    toDOM: (): DOMOutputSpec => ['em', 0],
  },
  underline: {
    parseDOM: [{ tag: 'u' }, { style: 'text-decoration=underline' }],
    toDOM: (): DOMOutputSpec => ['u', 0],
  },
  superscript: {
    excludes: 'superscript subscript',
    parseDOM: [{ tag: 'sup' }],
    toDOM: (): DOMOutputSpec => ['sup', 0],
  },
  subscript: {
    excludes: 'superscript subscript',
    parseDOM: [{ tag: 'sub' }],
    toDOM: (): DOMOutputSpec => ['sub', 0],
  },
  small_caps: {
    parseDOM: [{ tag: 'span.small-caps' }],
    toDOM: (): DOMOutputSpec => ['span', { class: 'small-caps' }, 0],
  },
  font_family: {
    attrs: { font: { validate: checkFont } },
    parseDOM: [
      {
        tag: 'span[data-font]',
        getAttrs: (dom: HTMLElement) => (isFont(dom.dataset.font) ? { font: dom.dataset.font } : false),
      },
    ],
    toDOM: (mark): DOMOutputSpec => {
      const { font } = mark.attrs
      return ['span', { 'data-font': font, style: `font-family: ${isFont(font) ? FONTS[font].css : 'inherit'}` }, 0]
    },
  },
  font_size: {
    attrs: { size: { validate: 'number' } },
    parseDOM: [
      {
        tag: 'span[data-size]',
        getAttrs: (dom: HTMLElement) => (Number(dom.dataset.size) > 0 ? { size: Number(dom.dataset.size) } : false),
      },
    ],
    toDOM: (mark): DOMOutputSpec => [
      'span',
      { 'data-size': mark.attrs.size, style: `font-size: ${mark.attrs.size * PX_PER_PT}px` },
      0,
    ],
  },
} satisfies Record<string, MarkSpec>

export const schema = new Schema({ nodes, marks })
export type MarkName = keyof typeof marks
