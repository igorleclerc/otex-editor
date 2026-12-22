import type { Node } from 'prosemirror-model'

export interface OutlineItem {
  /** Position du titre dans le document. */
  pos: number
  level: number
  title: string
  /** « 1.2 », ou une chaîne vide si le titre n'est pas numéroté. */
  number: string
}

/** Le texte d'un titre ou d'un paragraphe, sans celui de ses notes de bas de page. */
const textWithoutNotes = (node: Node) =>
  node.children.map((child) => (child.type.name === 'footnote' ? '' : child.textContent)).join('')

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
    items.push({ pos, level, title: textWithoutNotes(node), number })
  })
  return items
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
    if (node.type.name === 'heading' && node.attrs.level === 1) {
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
