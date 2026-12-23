import type { Node } from 'prosemirror-model'
import type { Language } from '../i18n/translate'
import { getNumbers, getOutline } from './outline'

export type TargetKind = 'heading' | 'figure' | 'table_figure' | 'equation'
/** Ce qu'écrit un renvoi : « figure 2.1 », « 2.1 », « page 5 » ou le titre. */
export type CrossReferenceForm = 'label' | 'number' | 'page' | 'title'

/** Un élément auquel un renvoi peut mener. */
export interface Target {
  pos: number
  kind: TargetKind
  /** Le nom par lequel les renvois le désignent, dès qu'il y en a un. */
  id: string | null
  /** Une chaîne vide s'il n'est pas numéroté. */
  number: string
  /** Le titre ou la légende. */
  title: Node | null
  /** Le LaTeX d'une équation. */
  latex: string
  level: number
  /** Celle du document, pour écrire « tableau 1 » ou « table 1 ». */
  language: Language
  /** Le nom écrit dans le code, pour un élément d'un bloc LaTeX. */
  label?: string
}

/** Le nom que nos renvois donnent à un `\\label`. Le même nom donne toujours le même résultat. */
export function labelId(label: string): string {
  const base = label.toLowerCase().replace(/[^a-z0-9]/g, '')
  if (base === label && base.length <= 32) return base
  let hash = 0x811c9dc5
  for (const character of label) hash = Math.imul(hash ^ character.codePointAt(0)!, 0x01000193)
  return `${base.slice(0, 24)}${(hash >>> 0).toString(36)}`
}

export function listTargets(doc: Node): Target[] {
  const raw: Target[] = []
  const { language } = doc.attrs
  const numbers = new Map<number, string>([
    ...getOutline(doc).map(({ pos, number }) => [pos, number] as const),
    ...(['figure', 'table_figure', 'equation'] as const).flatMap((type) => [
      ...getNumbers(doc, type, (labels, number, pos) => {
        for (const label of labels) raw.push({ pos, kind: type, id: labelId(label), number, title: null, latex: '', level: 0, language, label })
      }),
    ]),
  ])
  const targets: Target[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'figure_row') return true
    const kind = node.type.name as TargetKind
    if (kind !== 'heading' && kind !== 'figure' && kind !== 'table_figure' && kind !== 'equation') return false
    targets.push({
      pos,
      kind,
      id: node.attrs.id,
      number: numbers.get(pos) ?? '',
      title: kind === 'equation' ? null : kind === 'heading' ? node : node.firstChild,
      latex: node.attrs.latex ?? '',
      level: (node.attrs.level ?? 0) + (doc.attrs.hasChapters ? 0 : 1),
      language,
    })
    return false
  })
  return [...targets, ...raw].sort((a, b) => a.pos - b.pos)
}

export type Targets = ReadonlyMap<string, Target>

export const targetsById = (doc: Node): Targets =>
  new Map(listTargets(doc).flatMap((target) => (target.id ? [[target.id, target] as const] : [])))

export const MISSING_TARGET = '(renvoi sans cible)'

const WORDS: Record<Language, Record<Exclude<TargetKind, 'heading'> | 'chapter' | 'section', string>> = {
  fr: { chapter: 'chapitre', section: 'section', figure: 'figure', table_figure: 'tableau', equation: 'équation' },
  en: { chapter: 'chapter', section: 'section', figure: 'figure', table_figure: 'table', equation: 'equation' },
}
const wordFor = ({ kind, level, language }: Target) =>
  WORDS[language][kind === 'heading' ? (level === 1 ? 'chapter' : 'section') : kind]

/**
 * Ce qu'un renvoi écrit vraiment. Sans numéro, il se rabat sur le titre. `null` s'il n'a rien à écrire.
 * `word` précède le numéro ; le numéro d'une équation est entre parenthèses.
 */
export function describe(
  target: Target | undefined,
  form: CrossReferenceForm,
): { shows: 'number' | 'page'; word: string } | { shows: 'title'; title: Node } | null {
  if (!target) return null
  if (form === 'page') return { shows: 'page', word: 'page' }
  if (form !== 'title' && target.number) return { shows: 'number', word: form === 'label' ? wordFor(target) : '' }
  return target.title?.childCount ? { shows: 'title', title: target.title } : null
}

export const numberOf = ({ kind, number }: Target) => (kind === 'equation' ? `(${number})` : number)

/** Le mot et le numéro restent sur la même ligne. */
export const withWord = (word: string, number: string) => (word ? `${word}\u00a0${number}` : number)
