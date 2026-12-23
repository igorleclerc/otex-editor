import type { Mark } from 'prosemirror-model'
import type { Bands } from './bands'
import { toLatex } from './latex'
import { trialMath } from './math'
import { citationId, type References } from './references'
import { schema, type TableBorders } from './schema'
import { LOGO_HEIGHTS, type TitlePage } from './title-page'
import { FONTS, type FontId } from './typography'


const { marks } = schema
const paragraph = (...applied: Mark[]) => schema.node('paragraph', null, schema.text('Essai « œuvre » 1ᵉ', applied))

/** Toutes les graisses d'une police. */
const everyFace = (font: FontId) => {
  const family = marks.font_family.create({ font })
  const [strong, em, caps] = [marks.strong.create(), marks.em.create(), marks.small_caps.create()]
  return [[], [strong], [em], [strong, em], [caps], [strong, caps], [em, caps]].map((face) => paragraph(family, ...face))
}

const SIZES = String.raw`\sum x^{x^{x}}\mathbb{R}\nsubseteq\mathbf{x}\mathfrak{g}\in\mathrm{x1}`

const cited = [{ key: 'a', page: '' }]
const references: References = {
  citations: new Map([[citationId(cited), [{ text: '(Essai, 2024)' }]]]),
  list: [
    {
      key: 'a',
      label: [{ text: '[1]' }],
      text: [
        { text: 'Essai', bold: true },
        { text: 'Essai', italic: true },
        { text: 'Essai', small_caps: true },
        { text: 'e', superscript: true },
        { text: 'https://exemple.fr/a_b', url: 'https://exemple.fr/a_b' },
      ],
    },
  ],
  hanging: true,
}

const list = (type: 'bullet_list' | 'ordered_list') =>
  schema.node(type, null, schema.node('list_item', null, paragraph()))

const PIXEL = {
  png: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAMAAAAoyzS7AAAAA1BMVEV+fn7/FHDDAAAACklEQVQI12NgAAAAAgAB4iG8MwAAAABJRU5ErkJggg==',
  jpeg: '/9j/4AAQSkZJRgABAQAAAAAAAAD/2wBDABALDA4MChAODQ4SERATGCgaGBYWGDEjJR0oOjM9PDkzODdASFxOQERXRTc4UG1RV19iZ2hnPk1xeXBkeFxlZ2P/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAAf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AH//Z',
}

const figure = (type: keyof typeof PIXEL, numbered: boolean, align = 'center') =>
  schema.node(
    'figure',
    { src: `data:image/${type};base64,${PIXEL[type]}`, pixelWidth: 1, pixelHeight: 1, width: 10, align, numbered },
    schema.node('caption', null, schema.text('Légende')),
  )

const table = (borders: TableBorders) => {
  const row = () => schema.node('table_row', null, [schema.node('table_cell', null, schema.text('a')), schema.node('table_cell')])
  return schema.node('table_figure', { borders, numbered: borders !== 'none' }, [
    schema.node('caption', null, schema.text('Légende')),
    schema.node('table', null, [row(), row()]),
  ])
}

const titlePage: TitlePage = {
  kind: 'thesis',
  layout: 'banner',
  color: '1F3A5F',
  fields: { title: 'Titre', subtitle: 'Sous-titre', author: 'Nom', institution: 'École' },
  logos: (['png', 'jpeg'] as const).map((type) => ({
    src: `data:image/${type};base64,${PIXEL[type]}`,
    pixelWidth: 1,
    pixelHeight: 1,
  })),
  logoHeight: LOGO_HEIGHTS.medium,
}

const bands: Bands = {
  header: [{ show: 'title' }, { show: 'text', text: 'Essai' }, { show: 'chapter' }],
  footer: [{ show: 'pages' }, { show: 'none' }, { show: 'page' }],
  rule: true,
}

/**
 * Documents d'essai pour `scripts/collect-latex.mjs`. Ils doivent employer tout ce que le schéma
 * permet : un fichier LaTeX qu'ils n'utilisent pas ne serait pas livré avec l'application.
 * Il en faut un par taille de base, car LaTeX a un fichier de réglages pour chacune, et un par langue.
 */
export const trialDocuments = ([[10, 'fr'], [11, 'fr'], [12, 'fr'], [10, 'en']] as const).map(([fontSize, language]) =>
  schema.node('doc', { fontSize, language, titlePage, bands }, [
    ...[1, 2, 3].flatMap((level) =>
      [true, false].map((numbered) =>
        schema.node('heading', { level, numbered, id: `titre${level}${numbered}` }, [
          schema.text('Titre'),
          schema.node('cross_reference', { target: 'equation', form: 'page' }),
        ]),
      ),
    ),
    schema.node('equation', { latex: 'x', id: 'equation' }),
    ...(['label', 'number', 'page', 'title'] as const).map((form) =>
      schema.node(
        'paragraph',
        null,
        ['titre1true', 'titre2false', 'equation'].map((target) =>
          schema.node('cross_reference', { target, form }, undefined, [marks.underline.create()]),
        ),
      ),
    ),
    ...(Object.keys(FONTS) as FontId[]).flatMap(everyFace),
    paragraph(marks.underline.create()),
    paragraph(marks.link.create({ href: 'https://exemple.fr/a_b?c=d%20e#f' }), marks.underline.create()),
    paragraph(marks.superscript.create()),
    paragraph(marks.subscript.create()),
    paragraph(marks.font_size.create({ size: 24 })),
    schema.node('paragraph', { align: 'center' }, schema.node('hard_break')),
    schema.node('paragraph', { align: 'left' }),
    ...trialMath().map((latex, i) => schema.node('equation', { latex, numbered: i > 0, align: i ? 'center' : 'left' })),
    // LaTeX a un dessin de ses symboles pour chaque petite taille.
    ...[6, 7, 8, 9, 14, 20].map((size) =>
      schema.node('paragraph', null, schema.node('inline_equation', { latex: SIZES }, undefined, [marks.font_size.create({ size })])),
    ),
    figure('png', true),
    figure('jpeg', false),
    figure('png', true, 'left'),
    figure('png', true, 'right'),
    ...(['rules', 'grid', 'none'] as const).map((borders) => table(borders)),
    schema.node('figure_row', null, [figure('png', true), figure('jpeg', false, 'left')]),
    schema.node('paragraph', null, [
      schema.node('footnote', null, [schema.text('Essai'), schema.node('inline_equation', { latex: SIZES })]),
    ]),
    schema.node('paragraph', null, schema.node('citation', { items: cited })),
    schema.node('bibliography'),
    ...['headings', 'figures', 'tables'].map((kind) => schema.node('contents', { kind })),
    list('bullet_list'),
    list('ordered_list'),
    schema.node('blockquote', null, paragraph()),
    schema.node('latex_block', null, schema.text('\\bigskip')),
    schema.node('paragraph', null, schema.node('latex_inline', { latex: '\\LaTeX{}' })),
    schema.node('page_break'),
    paragraph(),
  ]),
)

export const trialLatex = () => trialDocuments.map((doc) => toLatex(doc, references))
