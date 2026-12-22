import type { Node } from 'prosemirror-model'

export interface OutlineItem {
  /** Position du titre dans le document. */
  pos: number
  level: number
  title: string
  /** « 1.2 », ou une chaîne vide si le titre n'est pas numéroté. */
  number: string
}

/** Le texte d'un titre pour le plan : sans ses notes de bas de page, et avec « … » à la place d'un renvoi. */
export const outlineText = (node: Node) =>
  node.children
    .map((child) => (child.type.name === 'footnote' ? '' : child.type.name === 'cross_reference' ? '…' : child.textContent))
    .join('')

/**
 * Liste les titres et calcule leurs numéros comme le fera LaTeX : un titre non numéroté
 * n'avance pas le compteur et ne remet pas à zéro celui de ses sous-titres.
 */
export function getOutline(doc: Node): OutlineItem[] {
  const counters = [0, 0, 0]
  const items: OutlineItem[] = []
  doc.forEach((node, pos) => {
    if (node.type.name !== 'heading') return
    const level: number = node.attrs.level
    let number = ''
    if (node.attrs.numbered) {
      counters[level - 1]++
      counters.fill(0, level)
      number = counters.slice(0, level).join('.')
    }
    items.push({ pos, level, title: outlineText(node), number })
  })
  return items
}

/** Le titre du document : celui de sa page de garde, ou son premier titre. */
export const documentTitle = (doc: Node): string | undefined =>
  doc.attrs.titlePage?.fields.title ?? getOutline(doc).find((item) => item.title)?.title

/** Ce que réunit une table : les titres, les figures ou les tableaux. */
export type ListKind = 'headings' | 'figures' | 'tables'

export interface ListEntry {
  /** Position du titre, de la figure ou du tableau. */
  pos: number
  level: number
  number: string
  /** Le titre ou la légende. */
  title: Node
}

/** Le titre de la table des matières elle-même, qui n'y figure pas, sauf si l'auteur l'a numéroté. */
export const isContentsTitle = (node: Node, next: Node | null | undefined) =>
  node.type.name === 'heading' && !node.attrs.numbered && next?.type.name === 'contents' && next.attrs.kind === 'headings'

/** Les lignes d'une table, comme les écrira LaTeX : une figure ou un tableau sans numéro n'y est pas. */
export function listEntries(doc: Node, kind: ListKind, depth: number): ListEntry[] {
  if (kind === 'headings') {
    return getOutline(doc)
      .filter(({ pos, level }) => {
        const title = doc.nodeAt(pos)!
        return level <= depth && !isContentsTitle(title, doc.nodeAt(pos + title.nodeSize))
      })
      .map(({ pos, level, number }) => ({ pos, level, number, title: doc.nodeAt(pos)! }))
  }
  const numbers = getNumbers(doc, kind === 'figures' ? 'figure' : 'table_figure')
  return [...numbers].map(([pos, number]) => ({ pos, level: 0, number, title: doc.nodeAt(pos)!.firstChild! }))
}

/**
 * Numérote les figures, les tableaux ou les équations comme LaTeX : « 2.1 » dans un chapitre, « 1 » avant le premier.
 * Les clés sont les positions des éléments. Chaque type a son propre compteur.
 */
export function getNumbers(doc: Node, type: 'figure' | 'table_figure' | 'equation'): Map<number, string> {
  const numbers = new Map<number, string>()
  let chapter = 0
  let count = 0
  doc.descendants((node, pos) => {
    if (node.type.name === 'figure_row') return true
    if (!node.attrs.numbered) return false
    if (node.type.name === 'heading' && node.attrs.level === 1 && doc.attrs.hasChapters) {
      chapter++
      count = 0
    } else if (node.type.name === type) {
      count++
      numbers.set(pos, chapter ? `${chapter}.${count}` : `${count}`)
    }
    return false
  })
  return numbers
}

export interface Statistics {
  words: number
  characters: number
  figures: number
  tables: number
  equations: number
  footnotes: number
}

/** Ce que contient le document, sans sa page de garde ni ses listes automatiques. */
export function countAll(doc: Node): Statistics {
  const counts: Record<string, number> = {}
  let characters = 0
  doc.descendants((node) => {
    counts[node.type.name] = (counts[node.type.name] ?? 0) + 1
    characters += [...(node.text ?? '')].length
  })
  const count = (name: string) => counts[name] ?? 0
  return {
    words: countWords(doc),
    characters,
    figures: count('figure'),
    tables: count('table_figure'),
    equations: count('equation') + count('inline_equation'),
    footnotes: count('footnote'),
  }
}

/** Compte les mots comme un traitement de texte : « l'équation » compte pour un seul mot. */
export function countWords(doc: Node): number {
  let words = 0
  doc.descendants((node) => {
    if (!node.inlineContent) return
    // Une note se compte à part : son appel touche le mot qui le précède.
    const text = node.children.map((child) => child.text ?? (child.type.name === 'footnote' ? '' : ' ')).join('')
    words += text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
  })
  return words
}
