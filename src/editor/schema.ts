import { Schema, type DOMOutputSpec, type MarkSpec, type NodeSpec } from 'prosemirror-model'

import { figureSize, IMAGE_SOURCE } from './image'
import { DEFAULT_FONT, FONTS, isFont, PX_PER_PT } from './typography'

export type Align = 'justify' | 'left' | 'center'
export type FigureAlign = 'left' | 'center' | 'right'

const align = {
  default: 'justify',
  validate: (value: unknown) => {
    if (value !== 'justify' && value !== 'left' && value !== 'center') throw new RangeError('Alignement inconnu')
  },
}

const figureAlign = {
  default: 'center',
  validate: (value: unknown) => {
    if (value !== 'left' && value !== 'center' && value !== 'right') throw new RangeError('Alignement inconnu')
  },
}

function checkFont(value: unknown) {
  if (!isFont(value)) throw new RangeError('Police inconnue')
}

function checkImage(value: unknown) {
  if (typeof value !== 'string' || !IMAGE_SOURCE.test(value)) throw new RangeError('Image illisible')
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
  }
}

function parseAlign(dom: HTMLElement): Align {
  const value = dom.dataset.align ?? dom.style.textAlign
  return value === 'left' || value === 'center' ? value : 'justify'
}

/** Ce qu'un document peut contenir. Le LaTeX sera produit à partir de cet arbre. */
const nodes = {
  doc: {
    content: 'block+',
    attrs: {
      font: { default: DEFAULT_FONT, validate: checkFont },
      fontSize: { default: 12, validate: 'number' },
      lineSpacing: { default: 1.5, validate: 'number' },
    },
  },
  paragraph: {
    content: 'inline*',
    group: 'block',
    attrs: { align },
    parseDOM: [{ tag: 'p', getAttrs: (dom) => ({ align: parseAlign(dom) }) }],
    toDOM: (node): DOMOutputSpec => ['p', { 'data-align': node.attrs.align }, 0],
  },
  /** Titre 1 = chapitre, Titre 2 = section, Titre 3 = sous-section. */
  heading: {
    content: 'inline*',
    group: 'block',
    defining: true,
    attrs: { level: { default: 1, validate: 'number' }, numbered: { default: true, validate: 'boolean' } },
    parseDOM: [1, 2, 3].map((level) => ({
      tag: `h${level}`,
      getAttrs: (dom: HTMLElement) => ({ level, numbered: dom.dataset.numbered !== 'false' }),
    })),
    toDOM: (node): DOMOutputSpec => [`h${node.attrs.level}`, { 'data-numbered': String(node.attrs.numbered) }, 0],
  },
  /** Saut de page demandé par l'auteur. Les autres sont calculés à l'affichage. */
  page_break: {
    group: 'block',
    atom: true,
    parseDOM: [{ tag: 'div[data-page-break]' }],
    toDOM: (): DOMOutputSpec => ['div', { 'data-page-break': '', class: 'page-break' }, 'Saut de page'],
  },
  /** Une image et sa légende. L'image est dans le document : le fichier `.otex` se suffit à lui-même. */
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
      align: figureAlign,
      numbered: { default: true, validate: 'boolean' },
    },
    parseDOM: [{ tag: 'figure', getAttrs: parseFigure }],
    toDOM: (node): DOMOutputSpec => {
      const { src, pixelWidth, pixelHeight, width, align, numbered } = node.attrs
      const size = figureSize(node)
      return [
        'figure',
        {
          'data-width': width,
          'data-align': align,
          'data-numbered': String(numbered),
          'data-pixels': `${pixelWidth} ${pixelHeight}`,
        },
        ['img', { src, alt: '', contenteditable: 'false', style: `width: ${size.width}px; aspect-ratio: ${pixelWidth} / ${pixelHeight}` }],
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
