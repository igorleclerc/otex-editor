import type { Node } from 'prosemirror-model'

/** Ce qui change entre deux états du document, élargi aux éléments entiers de premier niveau. */
export interface Change {
  /** Le début du passage, au même endroit dans les deux documents. */
  from: number
  /** Sa fin dans l'ancien document, puis dans le nouveau. */
  oldTo: number
  newTo: number
  before: readonly Node[]
  after: readonly Node[]
}

export function changeBetween(old: Node, doc: Node): Change {
  const [before, after] = [old.children, doc.children]
  let start = 0
  let from = 0
  while (start < before.length && start < after.length && before[start] === after[start]) from += before[start++].nodeSize
  let [oldEnd, newEnd] = [before.length, after.length]
  let [oldTo, newTo] = [old.content.size, doc.content.size]
  while (oldEnd > start && newEnd > start && before[oldEnd - 1] === after[newEnd - 1]) {
    oldTo -= before[--oldEnd].nodeSize
    newTo -= after[--newEnd].nodeSize
  }
  return { from, oldTo, newTo, before: before.slice(start, oldEnd), after: after.slice(start, newEnd) }
}

const TEXT = new Set(['paragraph', 'blockquote', 'bullet_list', 'ordered_list', 'list_item', 'text', 'hard_break', 'inline_equation', 'citation', 'cross_reference'])

/** Les titres, les figures, les notes et tout ce qui peut porter un numéro. */
const numbered = (blocks: readonly Node[]): Node[] =>
  blocks.flatMap((node) => (TEXT.has(node.type.name) ? numbered(node.children) : [node]))

/** Vrai si seul du texte change : aucun numéro, aucun titre et aucune note ne change ailleurs. */
export function isOnlyText({ before, after }: Change): boolean {
  const [old, now] = [numbered(before), numbered(after)]
  return old.length === now.length && old.every((node, index) => node === now[index])
}
