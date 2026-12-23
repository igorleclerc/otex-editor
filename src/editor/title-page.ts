import { translate, type Language } from '../i18n/translate'
import { IMAGE_SOURCE, type Picture } from './image'
import type { Sheet } from './sheet'

/** Le type de document, qui décide des informations demandées. */
export type TitlePageKind =
  | 'document'
  | 'article'
  | 'lab'
  | 'technical'
  | 'report'
  | 'proposal'
  | 'book'
  | 'project'
  | 'internship'
  | 'thesis'
export type TitlePageLayout = 'classic' | 'journal' | 'banner' | 'strip' | 'sheet' | 'modern' | 'minimal'
export type FieldName =
  | 'title'
  | 'subtitle'
  | 'author'
  | 'email'
  | 'year'
  | 'institution'
  | 'department'
  | 'program'
  | 'company'
  | 'client'
  | 'product'
  | 'period'
  | 'mentor'
  | 'supervisor'
  | 'version'
  | 'reference'
  | 'date'
  | 'abstract'
  | 'keywords'

export interface TitlePage {
  kind: TitlePageKind
  layout: TitlePageLayout
  /** Une des couleurs de `COLORS`. */
  color: string
  /** Ce que l'auteur a rempli. Un champ vide n'est pas imprimé. */
  fields: Partial<Record<FieldName, string>>
  logos: Picture[]
  /** Hauteur des logos, en pixels de page. */
  logoHeight: number
}

export interface Field {
  name: FieldName
  label: string
  /** Le libellé imprimé dans la présentation « Fiche », s'il diffère. */
  short?: string
  example: string
  /** Partage sa ligne avec le champ voisin. */
  half?: boolean
  /** Un paragraphe, et non une ligne. */
  long?: boolean
}

/** Une ligne de la page : un champ, avec ce qui le précède. */
type Line = [before: string, field: FieldName]

interface Kind {
  label: string
  /** La présentation proposée au départ. */
  layout: TitlePageLayout
  fields: Field[]
  /** Le type du document, écrit au-dessus du titre. */
  heading?: string
  /** La ligne au-dessus du nom de l'auteur. */
  presented?: string
  /** L'organisation. */
  place: FieldName[]
  /** Les lignes sous le nom de l'auteur. */
  details: Line[]
  footer: Line[]
}

const subtitle: Field = { name: 'subtitle', label: 'Sous-titre (facultatif)', example: 'Sous-titre' }
const author: Field = { name: 'author', label: 'Auteur ou autrice', short: 'Auteur', example: 'Prénom Nom', half: true }
const authors: Field = { name: 'author', label: 'Auteurs', example: 'Prénom Nom, Prénom Nom' }
const year: Field = { name: 'year', label: 'Année universitaire', example: '2026–2027', half: true }
const institution: Field = { name: 'institution', label: 'Établissement', example: 'Université ou école' }
const program: Field = { name: 'program', label: 'Formation', example: 'Diplôme, spécialité' }
const date: Field = { name: 'date', label: 'Date', example: '12 juin 2027', half: true }
const version: Field = { name: 'version', label: 'Version', example: '1.0', half: true }
const reference: Field = { name: 'reference', label: 'Référence', example: 'REF-001', half: true }
const email: Field = { name: 'email', label: 'Adresse e-mail', short: 'E-mail', example: 'nom@exemple.fr', half: true }

export const KINDS: Record<TitlePageKind, Kind> = {
  document: {
    label: 'Document simple',
    layout: 'classic',
    fields: [
      { name: 'title', label: 'Titre', example: 'Titre du document' },
      subtitle,
      author,
      date,
      { name: 'institution', label: 'Organisation', example: 'Entreprise, association ou école' },
    ],
    place: ['institution'],
    details: [],
    footer: [['', 'date']],
  },
  article: {
    label: 'Article scientifique',
    layout: 'journal',
    fields: [
      { name: 'title', label: "Titre de l'article", example: "Titre de l'article" },
      authors,
      { name: 'institution', label: 'Laboratoire ou affiliation', short: 'Affiliation', example: 'Laboratoire, université, ville' },
      email,
      date,
      { name: 'abstract', label: 'Résumé', example: "Le résumé de l'article, en quelques phrases.", long: true },
      { name: 'keywords', label: 'Mots-clés', example: 'mot, mot, mot' },
    ],
    place: ['institution'],
    details: [['', 'email']],
    footer: [['', 'date']],
  },
  lab: {
    label: "Compte rendu d'expérience",
    layout: 'sheet',
    heading: "Compte rendu d'expérience",
    fields: [
      { name: 'title', label: "Titre de l'expérience", example: "Titre de l'expérience" },
      authors,
      { name: 'institution', label: 'Laboratoire', example: 'Laboratoire' },
      { name: 'supervisor', label: 'Responsable', example: 'Nom', half: true },
      { ...date, label: "Date de l'expérience", short: 'Date' },
      { ...reference, half: false },
      { name: 'abstract', label: 'Objectif', example: "Ce que l'expérience cherche à montrer.", long: true },
    ],
    place: ['institution'],
    details: [
      ['Responsable : ', 'supervisor'],
      ['Référence : ', 'reference'],
    ],
    footer: [['', 'date']],
  },
  technical: {
    label: 'Documentation technique',
    layout: 'strip',
    heading: 'Documentation technique',
    fields: [
      { name: 'title', label: 'Titre', example: 'Guide de mise en service' },
      { name: 'product', label: 'Produit ou système', short: 'Produit', example: 'Produit ou système' },
      version,
      reference,
      author,
      date,
      { name: 'institution', label: 'Organisation', example: 'Organisation' },
    ],
    place: ['institution'],
    details: [
      ['Produit : ', 'product'],
      ['Version ', 'version'],
      ['Référence : ', 'reference'],
    ],
    footer: [['', 'date']],
  },
  report: {
    label: 'Rapport professionnel',
    layout: 'banner',
    heading: 'Rapport',
    fields: [
      { name: 'title', label: 'Titre du rapport', example: 'Titre du rapport' },
      subtitle,
      author,
      { name: 'department', label: 'Service', example: 'Service', half: true },
      { name: 'institution', label: 'Entreprise ou organisation', short: 'Organisation', example: 'Entreprise ou organisation' },
      { name: 'client', label: 'Destinataire', example: 'Direction, client ou partenaire' },
      version,
      date,
    ],
    place: ['institution', 'department'],
    details: [
      ["À l'attention de ", 'client'],
      ['Version ', 'version'],
    ],
    footer: [['', 'date']],
  },
  proposal: {
    label: 'Proposition commerciale',
    layout: 'modern',
    heading: 'Proposition commerciale',
    fields: [
      { name: 'title', label: 'Objet', example: 'Objet de la proposition' },
      { name: 'client', label: 'Client', example: 'Nom du client' },
      { name: 'institution', label: 'Votre entreprise', short: 'Entreprise', example: 'Nom de votre entreprise' },
      { ...author, label: 'Contact', short: 'Contact' },
      email,
      reference,
      date,
    ],
    place: ['institution'],
    details: [
      ['', 'email'],
      ['Pour ', 'client'],
      ['Référence : ', 'reference'],
    ],
    footer: [['', 'date']],
  },
  book: {
    label: 'Livre',
    layout: 'minimal',
    fields: [
      { name: 'title', label: 'Titre du livre', example: 'Titre du livre' },
      subtitle,
      { ...author, half: false },
      { name: 'institution', label: "Maison d'édition", short: 'Édition', example: "Maison d'édition", half: true },
      { ...date, label: 'Année', example: '2027' },
    ],
    place: ['institution'],
    details: [],
    footer: [['', 'date']],
  },
  project: {
    label: 'Rapport de projet',
    layout: 'banner',
    fields: [
      { name: 'title', label: 'Titre du projet', example: 'Titre du projet' },
      subtitle,
      authors,
      { ...institution, example: 'Établissement ou entreprise' },
      { ...program, label: 'Formation ou service', example: 'Formation ou service' },
      { name: 'supervisor', label: 'Encadrement', example: 'Nom', half: true },
      date,
    ],
    presented: 'Rapport de projet présenté par',
    place: ['institution', 'program'],
    details: [['Encadrement : ', 'supervisor']],
    footer: [['', 'date']],
  },
  internship: {
    label: 'Rapport de stage',
    layout: 'modern',
    fields: [
      { name: 'title', label: 'Titre du rapport', example: 'Titre du rapport' },
      subtitle,
      author,
      year,
      institution,
      program,
      { name: 'company', label: "Entreprise ou organisme d'accueil", short: "Organisme d'accueil", example: "Entreprise d'accueil", half: true },
      { name: 'period', label: 'Dates du stage', example: 'du 1er avril au 30 juin 2027', half: true },
      { name: 'mentor', label: "Encadrement dans l'entreprise", example: 'Nom', half: true },
      { name: 'supervisor', label: "Encadrement dans l'établissement", example: 'Nom', half: true },
    ],
    presented: 'Rapport de stage présenté par',
    place: ['institution', 'program'],
    details: [
      ['Stage effectué chez ', 'company'],
      ['', 'period'],
      ["Encadrement dans l'entreprise : ", 'mentor'],
      ["Encadrement dans l'établissement : ", 'supervisor'],
    ],
    footer: [['Année universitaire ', 'year']],
  },
  thesis: {
    label: 'Mémoire ou thèse',
    layout: 'classic',
    fields: [
      { name: 'title', label: 'Titre', example: 'Titre du mémoire ou de la thèse' },
      subtitle,
      author,
      year,
      institution,
      program,
      { name: 'supervisor', label: 'Direction', example: 'Nom', half: true },
      { ...date, label: 'Date de soutenance', short: 'Soutenance' },
    ],
    presented: 'Présenté par',
    place: ['institution', 'program'],
    details: [
      ['Sous la direction de ', 'supervisor'],
      ['Soutenance : ', 'date'],
    ],
    footer: [['Année universitaire ', 'year']],
  },
}

/** Les types, rangés par usage. */
export const KIND_GROUPS: [label: string, kinds: TitlePageKind[]][] = [
  ['Général', ['document', 'book']],
  ['Science', ['article', 'lab']],
  ['Entreprise', ['report', 'proposal', 'technical']],
  ['Études', ['project', 'internship', 'thesis']],
]

export const LAYOUTS: Record<TitlePageLayout, string> = {
  classic: 'Classique',
  journal: 'Revue',
  banner: 'Bandeau',
  strip: 'Bordure',
  sheet: 'Fiche',
  modern: 'Moderne',
  minimal: 'Épurée',
}

/** Assez foncées pour porter un titre blanc. */
export const COLORS: Record<string, string> = {
  '1F3A5F': 'Bleu nuit',
  '1A5BBE': 'Bleu',
  '0F6B66': 'Bleu-vert',
  '2F6B3A': 'Vert',
  '8C1D40': 'Bordeaux',
  A3450B: 'Brique',
  '5B3FA0': 'Violet',
  '1F1F1F': 'Noir',
}

export const LOGO_HEIGHTS = { small: 45, medium: 70, large: 105 }
export const MAX_LOGOS = 2
const MAX_LOGO_WIDTH = 260

export const newTitlePage = (today = new Date()): TitlePage => {
  // L'année universitaire commence en septembre.
  const start = today.getFullYear() - (today.getMonth() < 8 ? 1 : 0)
  return {
    kind: 'document',
    layout: KINDS.document.layout,
    color: '1F3A5F',
    fields: { year: `${start}–${start + 1}` },
    logos: [],
    logoHeight: LOGO_HEIGHTS.medium,
  }
}

/** Un résumé plus long ne tiendrait pas sur la page. */
export const LONGEST = 1200

const oneLine = (text = '') => text.trim().replace(/\s+/g, ' ')

/** Ce qui sera enregistré : les champs du type choisi, sans les vides. */
export function cleanTitlePage({ kind, layout, color, fields, logos, logoHeight }: TitlePage): TitlePage {
  const filled = KINDS[kind].fields.flatMap(({ name }) => {
    const text = oneLine(fields[name])
    return text ? [[name, text.slice(0, LONGEST)]] : []
  })
  return {
    kind,
    layout,
    color,
    fields: Object.fromEntries(filled),
    logos: logos.map(({ src, pixelWidth, pixelHeight }) => ({ src, pixelWidth, pixelHeight })),
    logoHeight,
  }
}

/** Refuse une page de garde abîmée dans un fichier. */
export function checkTitlePage(value: unknown) {
  if (value === null) return
  const { kind, layout, color, fields, logos, logoHeight } = (value ?? {}) as Partial<TitlePage>
  const areFieldsRight =
    !!fields &&
    typeof fields === 'object' &&
    Object.hasOwn(KINDS, kind ?? '') &&
    Object.entries(fields).every(
      ([name, text]) => KINDS[kind!].fields.some((field) => field.name === name) && typeof text === 'string' && text.length <= LONGEST,
    )
  const isLogo = ({ src, pixelWidth, pixelHeight }: Partial<Picture>) =>
    typeof src === 'string' && IMAGE_SOURCE.test(src) && Number(pixelWidth) > 0 && Number(pixelHeight) > 0
  const areLogosRight = Array.isArray(logos) && logos.length <= MAX_LOGOS && logos.every((logo) => isLogo(logo ?? {}))
  const isHeightRight = typeof logoHeight === 'number' && Object.values(LOGO_HEIGHTS).includes(logoHeight)
  const isStyleRight = Object.hasOwn(LAYOUTS, layout ?? '') && Object.hasOwn(COLORS, color ?? '')
  if (!areFieldsRight || !areLogosRight || !isHeightRight || !isStyleRight) throw new RangeError('Page de garde incorrecte')
}

export const LINE_HEIGHT = 1.3

type Ink = 'accent' | 'white'

/** Ce qui se suit sur la page, de haut en bas. L'écran et le PDF dessinent la même liste. */
export type Item =
  | {
      type: 'text'
      text: string
      /** En points. */
      size: number
      bold?: boolean
      italic?: boolean
      justify?: boolean
      ink?: Ink
      /** Un exemple, pas encore rempli. */
      sample?: boolean
    }
  /** Un vide, en pixels de page. */
  | { type: 'space'; height: number }
  /** Un vide qui prend sa part de la place restante. */
  | { type: 'fill'; share: number }
  | { type: 'rule'; /** En pour cent du texte. */ width: number; thickness: number }
  | { type: 'logos'; height: number; logos: { src: string; width: number; height: number }[] }
  /** Un libellé et sa valeur, en deux colonnes. */
  | { type: 'row'; label: string; value: string; size: number; sample?: boolean }
  /** Un aplat de couleur sur toute la largeur de la feuille, depuis son bord haut. Toujours en premier. */
  | { type: 'band'; items: Item[] }
  /** Un aplat de couleur le long du bord gauche de la feuille. Il ne prend pas de place. */
  | { type: 'strip'; width: number }

/** Largeur de la colonne des libellés, en pour cent du texte. */
export const LABEL_WIDTH = 32

export const isCentered = ({ layout }: TitlePage) => layout === 'classic' || layout === 'minimal' || layout === 'journal'

/** La feuille pour laquelle les modèles sont dessinés. */
const DRAWN_FOR = { width: 744, height: 1052 }

/** Une page de garde a la même allure sur toutes les feuilles : sur une petite, elle est réduite. */
export const titleScale = ({ width, height }: Sheet) => Math.min(1, width / DRAWN_FOR.width, height / DRAWN_FOR.height)

/**
 * Compose la page, à l'échelle 1. `margin` est la marge de la feuille à cette échelle.
 * Les libellés s'écrivent dans la langue du document. `samples` montre un exemple à la place de chaque champ vide.
 */
export function composeTitlePage(page: TitlePage, margin: number, language: Language, samples = false): Item[] {
  const { layout, logos, logoHeight } = page
  const kind = KINDS[page.kind]
  const tr = (text: string) => translate(text, language)

  type Style = Omit<Extract<Item, { type: 'text' }>, 'type' | 'text' | 'sample'>
  /** Ce qu'écrit un champ, ou `null` s'il n'y a rien à écrire. */
  const read = (name: FieldName) => {
    const field = kind.fields.find((known) => known.name === name)
    const text = oneLine(page.fields[name])
    if (!field || (!text && !samples)) return null
    return { field, text: text || `[${tr(field.example)}]`, sample: !text }
  }
  const line = (name: FieldName, style: Style, before = ''): Item[] => {
    const found = read(name)
    return found ? [{ type: 'text', text: `${before}${found.text}`, sample: found.sample, ...style }] : []
  }
  const lines = (list: Line[], style: Style) => list.flatMap(([before, field]) => line(field, style, tr(before)))
  const space = (height: number): Item => ({ type: 'space', height })
  const fill = (share: number): Item => ({ type: 'fill', share })
  const rule = (width: number, thickness: number): Item => ({ type: 'rule', width, thickness })
  /** Un groupe vide ne laisse pas son espace. */
  const after = (height: number, items: Item[]): Item[] => (items.length ? [space(height), ...items] : [])
  const before = (items: Item[], height: number): Item[] => (items.length ? [...items, space(height)] : [])

  const logoRow: Item[] = logos.length
    ? [
        {
          type: 'logos',
          height: logoHeight,
          logos: logos.map(({ src, pixelWidth, pixelHeight }) => {
            const height = Math.min(logoHeight, (MAX_LOGO_WIDTH * pixelHeight) / pixelWidth)
            return { src, height, width: (height * pixelWidth) / pixelHeight }
          }),
        },
      ]
    : []
  const heading = (ink: Ink): Item[] => (kind.heading ? [{ type: 'text', text: tr(kind.heading), size: 13, bold: true, ink }] : [])
  const small = { size: 12 }
  const place = kind.place.flatMap((name) => line(name, { size: 14 }))
  const name = line('author', { size: 15, bold: true })
  const signature: Item[] = [
    ...(kind.presented && name.length ? [{ type: 'text', text: tr(kind.presented), ...small } as const, space(4)] : []),
    ...name,
  ]
  const details = lines(kind.details, small)
  const footer = lines(kind.footer, small)
  const bottom = [...place, ...after(place.length ? 8 : 0, footer)]

  const abstractLabel = read('abstract')?.field.label
  const abstract: Item[] = [
    ...(abstractLabel ? [{ type: 'text', text: tr(abstractLabel), size: 11, bold: true, ink: 'accent' } as const, space(4)] : []),
    ...line('abstract', { size: 11, justify: true }),
    ...after(abstractLabel ? 10 : 0, line('keywords', { size: 11, justify: true }, tr('Mots-clés : '))),
  ]

  switch (layout) {
    case 'classic':
      return [
        ...logoRow,
        ...after(logos.length ? 48 : 24, place),
        fill(1),
        ...before(heading('accent'), 16),
        rule(100, 1),
        space(24),
        ...line('title', { size: 26, bold: true }),
        space(24),
        rule(100, 1),
        ...after(16, line('subtitle', { size: 16, italic: true })),
        ...after(72, signature),
        ...after(32, details),
        ...after(40, abstract),
        fill(2),
        ...footer,
      ]
    case 'journal':
      return [
        ...before(logoRow, 40),
        ...before(heading('accent'), 12),
        ...line('title', { size: 22, bold: true }),
        ...after(8, line('subtitle', { size: 14, italic: true })),
        ...after(24, line('author', { size: 13 })),
        ...after(6, kind.place.flatMap((field) => line(field, { size: 11, italic: true }))),
        ...after(6, details),
        ...after(6, footer),
        space(32),
        rule(100, 1),
        ...(abstract.length ? [space(16), ...abstract, space(16), rule(100, 1)] : []),
        fill(1),
      ]
    case 'banner':
      return [
        {
          type: 'band',
          items: [
            space(margin + 24),
            ...before(heading('white'), 12),
            ...line('title', { size: 32, bold: true, ink: 'white' }),
            ...after(12, line('subtitle', { size: 17, ink: 'white' })),
            space(56),
          ],
        },
        ...after(40, logoRow),
        ...after(56, signature),
        ...after(24, details),
        ...after(32, abstract),
        fill(1),
        ...bottom,
      ]
    case 'strip':
      return [
        { type: 'strip', width: 44 },
        ...logoRow,
        ...after(logos.length ? 32 : 0, place),
        fill(3),
        ...before(heading('accent'), 12),
        ...line('title', { size: 30, bold: true }),
        ...after(12, line('subtitle', { size: 16 })),
        ...after(40, details),
        ...after(32, abstract),
        fill(4),
        ...signature,
        ...after(4, footer),
      ]
    case 'sheet': {
      const rows = kind.fields.flatMap(({ name: field, label, short }): Item[] => {
        const found = ['title', 'subtitle', 'abstract', 'keywords'].includes(field) ? null : read(field)
        if (!found) return []
        const { text: value, sample } = found
        return [space(8), { type: 'row', label: tr(short ?? label), value, sample, size: 12 }, space(8), rule(100, 1)]
      })
      return [
        ...before(logoRow, 40),
        ...before(heading('accent'), 10),
        rule(100, 4),
        space(28),
        ...line('title', { size: 26, bold: true }),
        ...after(10, line('subtitle', { size: 15 })),
        ...after(40, abstract),
        fill(1),
        ...(rows.length ? [rule(100, 2), ...rows] : []),
      ]
    }
    case 'modern':
      return [
        ...logoRow,
        fill(2),
        ...before(heading('accent'), 12),
        ...line('title', { size: 32, bold: true }),
        ...after(12, line('subtitle', { size: 17 })),
        space(32),
        rule(16, 5),
        ...after(32, signature),
        ...after(24, details),
        ...after(32, abstract),
        fill(3),
        ...bottom,
      ]
    case 'minimal':
      return [
        ...logoRow,
        fill(3),
        ...before(heading('accent'), 16),
        ...line('title', { size: 28, ink: 'accent' }),
        ...after(16, line('subtitle', { size: 15, italic: true })),
        ...after(56, name),
        ...after(24, details),
        ...after(32, abstract),
        fill(4),
        ...bottom,
      ]
  }
}
