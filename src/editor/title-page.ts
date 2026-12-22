import { IMAGE_SOURCE, type Picture } from './image'

/** Le type de document, qui décide des informations demandées. */
export type TitlePageKind = 'thesis' | 'internship' | 'project' | 'document'
export type TitlePageLayout = 'classic' | 'modern' | 'minimal'
export type FieldName =
  | 'title'
  | 'subtitle'
  | 'author'
  | 'year'
  | 'institution'
  | 'program'
  | 'company'
  | 'period'
  | 'mentor'
  | 'supervisor'
  | 'date'

export interface TitlePage {
  kind: TitlePageKind
  layout: TitlePageLayout
  /** Ce que l'auteur a rempli. Un champ vide n'est pas imprimé. */
  fields: Partial<Record<FieldName, string>>
  logos: Picture[]
  /** Hauteur des logos, en pixels de page. */
  logoHeight: number
}

export interface Field {
  name: FieldName
  label: string
  example: string
  /** Partage sa ligne avec le champ voisin. */
  half?: boolean
}

interface Kind {
  label: string
  description: string
  fields: Field[]
  /** La ligne au-dessus du nom de l'auteur. */
  presented: string
  /** Les lignes sous le nom de l'auteur, puis en bas de la page. */
  details: Line[]
  footer: Line[]
}

/** Une ligne de la page : un champ, avec ce qui le précède. */
type Line = [before: string, field: FieldName]

const subtitle: Field = { name: 'subtitle', label: 'Sous-titre (facultatif)', example: 'Sous-titre' }
const author: Field = { name: 'author', label: 'Auteur ou autrice', example: 'Prénom Nom', half: true }
const year: Field = { name: 'year', label: 'Année universitaire', example: '2026–2027', half: true }
const institution: Field = { name: 'institution', label: 'Établissement', example: 'Université ou école' }
const program: Field = { name: 'program', label: 'Formation', example: 'Diplôme, spécialité' }

export const KINDS: Record<TitlePageKind, Kind> = {
  document: {
    label: 'Document',
    description: 'Titre, auteur, organisation et date.',
    fields: [
      { name: 'title', label: 'Titre', example: 'Titre du document' },
      subtitle,
      { name: 'author', label: 'Auteur ou autrice', example: 'Prénom Nom', half: true },
      { name: 'date', label: 'Date', example: '12 juin 2027', half: true },
      { name: 'institution', label: 'Organisation', example: 'Entreprise, association ou école' },
    ],
    presented: '',
    details: [],
    footer: [['', 'date']],
  },
  project: {
    label: 'Rapport de projet',
    description: 'Avec l’équipe et la personne qui encadre.',
    fields: [
      { name: 'title', label: 'Titre du projet', example: 'Titre du projet' },
      subtitle,
      { name: 'author', label: 'Auteurs', example: 'Prénom Nom, Prénom Nom' },
      { name: 'institution', label: 'Établissement ou entreprise', example: 'Établissement ou entreprise' },
      { name: 'program', label: 'Formation ou service', example: 'Formation ou service' },
      { name: 'supervisor', label: 'Encadrement', example: 'Nom', half: true },
      { name: 'date', label: 'Date', example: '12 juin 2027', half: true },
    ],
    presented: 'Rapport de projet présenté par',
    details: [['Encadrement : ', 'supervisor']],
    footer: [['', 'date']],
  },
  internship: {
    label: 'Rapport de stage',
    description: 'Avec l’entreprise, les dates et les deux encadrements.',
    fields: [
      { name: 'title', label: 'Titre du rapport', example: 'Titre du rapport' },
      subtitle,
      author,
      year,
      institution,
      program,
      { name: 'company', label: "Entreprise ou organisme d'accueil", example: "Entreprise d'accueil", half: true },
      { name: 'period', label: 'Dates du stage', example: 'du 1er avril au 30 juin 2027', half: true },
      { name: 'mentor', label: "Encadrement dans l'entreprise", example: 'Nom', half: true },
      { name: 'supervisor', label: "Encadrement dans l'établissement", example: 'Nom', half: true },
    ],
    presented: 'Rapport de stage présenté par',
    details: [
      ['Stage effectué chez ', 'company'],
      ['', 'period'],
      ["Encadrement dans l'entreprise : ", 'mentor'],
      ["Encadrement dans l'établissement : ", 'supervisor'],
    ],
    footer: [['Année universitaire ', 'year']],
  },
  thesis: {
    label: 'Mémoire',
    description: 'Avec la direction, la soutenance et l’année.',
    fields: [
      { name: 'title', label: 'Titre du mémoire', example: 'Titre du mémoire' },
      subtitle,
      author,
      year,
      institution,
      program,
      { name: 'supervisor', label: 'Directeur ou directrice de mémoire', example: 'Nom', half: true },
      { name: 'date', label: 'Date de soutenance', example: '12 juin 2027', half: true },
    ],
    presented: 'Mémoire présenté par',
    details: [
      ['Sous la direction de ', 'supervisor'],
      ['Soutenance : ', 'date'],
    ],
    footer: [['Année universitaire ', 'year']],
  },
}

export const LAYOUTS: Record<TitlePageLayout, string> = { classic: 'Classique', modern: 'Moderne', minimal: 'Épurée' }

export const LOGO_HEIGHTS = { small: 45, medium: 70, large: 105 }
export const MAX_LOGOS = 2
const MAX_LOGO_WIDTH = 260

export const newTitlePage = (today = new Date()): TitlePage => {
  // L'année universitaire commence en septembre.
  const start = today.getFullYear() - (today.getMonth() < 8 ? 1 : 0)
  return {
    kind: 'document',
    layout: 'classic',
    fields: { year: `${start}–${start + 1}` },
    logos: [],
    logoHeight: LOGO_HEIGHTS.medium,
  }
}

const LONGEST = 500

/** Ce qui sera enregistré : les champs du type choisi, sans les vides. */
export function cleanTitlePage({ kind, layout, fields, logos, logoHeight }: TitlePage): TitlePage {
  const filled = KINDS[kind].fields.flatMap(({ name }) => {
    const text = fields[name]?.trim()
    return text ? [[name, text.slice(0, LONGEST)]] : []
  })
  return {
    kind,
    layout,
    fields: Object.fromEntries(filled),
    logos: logos.map(({ src, pixelWidth, pixelHeight }) => ({ src, pixelWidth, pixelHeight })),
    logoHeight,
  }
}

/** Refuse une page de garde abîmée dans un fichier. */
export function checkTitlePage(value: unknown) {
  if (value === null) return
  const { kind, layout, fields, logos, logoHeight } = (value ?? {}) as Partial<TitlePage>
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
  if (!areFieldsRight || !areLogosRight || !isHeightRight || !Object.hasOwn(LAYOUTS, layout ?? '')) {
    throw new RangeError('Page de garde incorrecte')
  }
}

export const LINE_HEIGHT = 1.3

/** Ce qui se suit sur la page, de haut en bas. L'écran et le PDF dessinent la même liste. */
export type Item =
  | { type: 'text'; text: string; /** En points. */ size: number; bold?: boolean; italic?: boolean; /** Un exemple, pas encore rempli. */ sample?: boolean }
  /** Un vide, en pixels de page. */
  | { type: 'space'; height: number }
  /** Un vide qui prend sa part de la place restante. */
  | { type: 'fill'; share: number }
  | { type: 'rule'; /** En pour cent du texte. */ width: number; thickness: number }
  | { type: 'logos'; height: number; logos: { src: string; width: number; height: number }[] }

export const isCentered = ({ layout }: TitlePage) => layout !== 'modern'

/** Compose la page. `samples` montre un exemple à la place de chaque champ vide. */
export function composeTitlePage(page: TitlePage, samples = false): Item[] {
  const { layout, logos, logoHeight } = page
  const kind = KINDS[page.kind]

  type Style = Pick<Extract<Item, { type: 'text' }>, 'size' | 'bold' | 'italic'>
  const line = (field: FieldName, style: Style, before = ''): Item[] => {
    const known = kind.fields.find(({ name }) => name === field)
    const text = page.fields[field]?.trim()
    if (!known || (!text && !samples)) return []
    return [{ type: 'text', text: `${before}${text || `[${known.example}]`}`, ...style, ...(!text && { sample: true }) }]
  }
  const lines = (list: Line[], style: Style) => list.flatMap(([before, field]) => line(field, style, before))
  const space = (height: number): Item => ({ type: 'space', height })
  const fill = (share: number): Item => ({ type: 'fill', share })
  /** Un groupe vide ne laisse pas son espace. */
  const after = (height: number, items: Item[]): Item[] => (items.length ? [space(height), ...items] : [])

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
  const small = { size: 12 }
  const place = [...line('institution', { size: 14 }), ...line('program', { size: 14 })]
  const name = line('author', { size: 15, bold: true })
  const signature: Item[] = [
    ...(kind.presented && name.length ? [{ type: 'text', text: kind.presented, ...small } as const, space(4)] : []),
    ...name,
  ]
  const details = lines(kind.details, small)
  const footer = lines(kind.footer, small)

  switch (layout) {
    case 'classic':
      return [
        ...logoRow,
        ...after(logos.length ? 48 : 24, place),
        fill(1),
        { type: 'rule', width: 100, thickness: 1 },
        space(24),
        ...line('title', { size: 26, bold: true }),
        space(24),
        { type: 'rule', width: 100, thickness: 1 },
        ...after(16, line('subtitle', { size: 16, italic: true })),
        ...after(72, signature),
        ...after(32, details),
        fill(2),
        ...footer,
      ]
    case 'modern':
      return [
        ...logoRow,
        fill(2),
        ...line('title', { size: 32, bold: true }),
        ...after(12, line('subtitle', { size: 17 })),
        space(32),
        { type: 'rule', width: 16, thickness: 5 },
        ...after(32, signature),
        ...after(24, details),
        fill(3),
        ...place,
        ...after(place.length ? 8 : 0, footer),
      ]
    case 'minimal':
      return [
        ...logoRow,
        fill(3),
        ...line('title', { size: 28 }),
        ...after(16, line('subtitle', { size: 15, italic: true })),
        ...after(56, name),
        ...after(24, details),
        fill(4),
        ...place,
        ...after(place.length ? 8 : 0, footer),
      ]
  }
}
