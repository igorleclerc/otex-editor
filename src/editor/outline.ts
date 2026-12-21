import type { Node } from 'prosemirror-model'

export interface OutlineItem {
  /** Position du titre dans le document. */
  pos: number
  level: number
  title: string
  /** « 1.2 », ou une chaîne vide si le titre n'est pas numéroté. */
  number: string
}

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
    items.push({ pos, level, title: node.textContent, number })
  })
  return items
}

/** Compte les mots comme un traitement de texte : « l'équation » compte pour un seul mot. */
export function countWords(doc: Node): number {
  const text = doc.textBetween(0, doc.content.size, ' ', ' ')
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length
}
