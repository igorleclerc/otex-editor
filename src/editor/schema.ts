import { Schema, type DOMOutputSpec, type MarkSpec, type NodeSpec } from 'prosemirror-model'

export type Align = 'justify' | 'left' | 'center'

const align = {
  default: 'justify',
  validate: (value: unknown) => {
    if (value !== 'justify' && value !== 'left' && value !== 'center') throw new RangeError('Alignement inconnu')
  },
}

function parseAlign(dom: HTMLElement): Align {
  const value = dom.dataset.align ?? dom.style.textAlign
  return value === 'left' || value === 'center' ? value : 'justify'
}

/** Ce qu'un document peut contenir. Le LaTeX sera produit à partir de cet arbre. */
const nodes = {
  doc: { content: 'block+' },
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
} satisfies Record<string, MarkSpec>

export const schema = new Schema({ nodes, marks })
export type MarkName = keyof typeof marks
