/** Les sources du document, telles que l'auteur les a saisies, et le style qui les met en forme. */

export const CITATION_STYLES = {
  apa: 'APA 7',
  ieee: 'IEEE',
  'iso690-author-date': 'ISO 690 (auteur-date)',
  'iso690-numeric': 'ISO 690 (numérique)',
  'chicago-author-date': 'Chicago (auteur-date)',
  biblatex: 'BibLaTeX (auteur-année)',
  'biblatex-initials': 'BibLaTeX (auteur-année, initiales)',
}
/** Les styles proposés. Les autres ne viennent que des réglages d'un fichier `.tex`. */
export const OFFERED_STYLES = ['apa', 'ieee', 'iso690-author-date', 'iso690-numeric', 'chicago-author-date'] as const
export type CitationStyle = keyof typeof CITATION_STYLES

export const SOURCE_TYPES = {
  book: 'Livre',
  chapter: 'Chapitre de livre',
  article: 'Article de revue',
  conference: 'Communication',
  thesis: 'Thèse ou mémoire',
  report: 'Rapport',
  web: 'Page web',
}
export type SourceType = keyof typeof SOURCE_TYPES

const FIELDS = [
  'author',
  'title',
  'date',
  'publisher',
  'place',
  'edition',
  'container',
  'editor',
  'volume',
  'number',
  'pages',
  'genre',
  'url',
  'accessed',
  'doi',
  'isbn',
] as const
export type SourceField = (typeof FIELDS)[number]

export interface Source extends Partial<Record<SourceField, string>> {
  /** Le nom court par lequel les citations désignent la source. */
  key: string
  type: SourceType
}

interface FieldSpec {
  field: SourceField
  label: string
  placeholder?: string
  /** Une date complète, choisie dans un calendrier. */
  isDay?: boolean
  /** Partage la ligne avec le champ suivant ou précédent. */
  half?: boolean
}

const title: FieldSpec = { field: 'title', label: 'Titre' }
const year: FieldSpec = { field: 'date', label: 'Année', placeholder: '2024', half: true }
const pages: FieldSpec = { field: 'pages', label: 'Pages', placeholder: '10-25', half: true }
const publisher: FieldSpec = { field: 'publisher', label: 'Éditeur', half: true }
const place: FieldSpec = { field: 'place', label: 'Lieu', placeholder: 'Paris', half: true }
const doi: FieldSpec = { field: 'doi', label: 'DOI', placeholder: '10.xxxx/…' }
const url: FieldSpec = { field: 'url', label: 'Adresse web', placeholder: 'https://…' }

/** Les champs à remplir pour chaque type, après les auteurs. */
export const SOURCE_FIELDS: Record<SourceType, FieldSpec[]> = {
  book: [title, year, { field: 'edition', label: 'Édition', placeholder: '2', half: true }, publisher, place, { field: 'isbn', label: 'ISBN' }, doi],
  chapter: [
    title,
    { field: 'container', label: 'Titre du livre' },
    { field: 'editor', label: 'Direction du livre', placeholder: 'Nom, Prénom' },
    year,
    pages,
    publisher,
    place,
  ],
  article: [
    title,
    { field: 'container', label: 'Revue' },
    year,
    pages,
    { field: 'volume', label: 'Volume', half: true },
    { field: 'number', label: 'Numéro', half: true },
    doi,
  ],
  conference: [title, { field: 'container', label: 'Titre des actes' }, year, pages, publisher, place, doi],
  thesis: [title, { field: 'genre', label: 'Nature', placeholder: 'Thèse de doctorat' }, { field: 'publisher', label: 'Université' }, year, url],
  report: [title, { field: 'publisher', label: 'Organisme' }, year, { field: 'number', label: 'Numéro', half: true }, url],
  web: [
    title,
    { field: 'container', label: 'Site' },
    { field: 'date', label: 'Date de publication', placeholder: '2024 ou 12/05/2024' },
    url,
    { field: 'accessed', label: 'Consultée le', isDay: true },
  ],
}

export function checkCitationStyle(value: unknown) {
  if (typeof value !== 'string' || !Object.hasOwn(CITATION_STYLES, value)) throw new RangeError('Style de citation inconnu')
}

export function checkSources(value: unknown) {
  if (!Array.isArray(value)) throw new RangeError('Sources incorrectes')
  const keys = new Set<string>()
  for (const source of value) {
    const { key, type, ...fields } = source ?? {}
    if (typeof key !== 'string' || !key || keys.has(key) || !Object.hasOwn(SOURCE_TYPES, type)) {
      throw new RangeError('Source incorrecte')
    }
    keys.add(key)
    for (const [field, text] of Object.entries(fields)) {
      if (!FIELDS.includes(field as SourceField) || typeof text !== 'string') throw new RangeError('Source incorrecte')
    }
  }
}

/** Les champs que le type de la source emploie. Les autres restent en mémoire, au cas où l'auteur change de type par erreur. */
export function usedFields(source: Source): Source {
  const { key, type, author } = source
  const fields = SOURCE_FIELDS[type].map(({ field }) => [field, source[field] ?? ''])
  return { key, type, author, ...Object.fromEntries(fields) }
}

export const isBlank = (source: Source) => !FIELDS.some((field) => source[field]?.trim())

/** Écrit « 12/05/2024 » comme « 2024-05-12 ». Renvoie `null` si ce n'est pas une date. */
export function readDate(text: string): string | null {
  const [, day, month, year] = /^(?:(?:(\d{1,2})\/)?(\d{1,2})\/)?(\d{4})$/.exec(text.trim()) ?? []
  const parts = year ? [year, month, day] : (/^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(text.trim())?.slice(1) ?? [])
  const [y, m = '1', d = '1'] = parts
  if (!y) return null
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)))
  if (date.getUTCMonth() !== Number(m) - 1 || date.getUTCDate() !== Number(d)) return null
  return parts
    .filter((part) => part !== undefined)
    .map((part) => part.padStart(2, '0'))
    .join('-')
}

const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

/** Les noms de famille, pour le tableau : « Knuth, D. E. » devient « Knuth ». */
export const familyNames = (author = '') =>
  author
    .split('\n')
    .map((line) => line.split(',')[0].trim())
    .filter(Boolean)

/** La clé proposée d'après l'auteur et l'année, comme « lamport1994 ». */
export function suggestKey(source: Source, others: Source[]): string {
  const word = familyNames(source.author)[0] ?? source.title?.trim().split(/\s+/)[0] ?? ''
  const base = plain(word).replace(/[^a-z0-9]/g, '') + (/\d{4}/.exec(source.date ?? '')?.[0] ?? '') || 'source'
  const taken = new Set(others.map(({ key }) => key))
  let key = base
  for (let i = 2; taken.has(key); i++) key = `${base}-${i}`
  return key
}

const isSame = (a?: string, b?: string) => !!a?.trim() && plain(a).replace(/\W+/g, ' ').trim() === plain(b ?? '').replace(/\W+/g, ' ').trim()

/** La même source, si l'auteur l'a déjà ajoutée. */
export const findSame = (present: Source[], source: Source) =>
  present.find(
    (other) =>
      isSame(source.doi, other.doi) ||
      (isSame(source.title, other.title) && source.date?.slice(0, 4) === other.date?.slice(0, 4) && source.type === other.type),
  )

/** Ajoute les sources qui manquent. Une source déjà là garde ce que l'auteur y a corrigé. */
export function mergeSources(present: Source[], imported: Source[]): Source[] {
  const all = [...present]
  for (const source of imported) {
    if (findSame(all, source)) continue
    let { key } = source
    for (let i = 2; all.some((other) => other.key === key); i++) key = `${source.key}-${i}`
    all.push({ ...source, key })
  }
  return all
}

/** Cherche tous les mots demandés, sans tenir compte des accents ni des majuscules. */
export function matches(source: Source, query: string): boolean {
  const text = plain([source.key, ...FIELDS.map((field) => source[field] ?? '')].join(' '))
  return plain(query)
    .split(/\s+/)
    .every((word) => text.includes(word))
}
