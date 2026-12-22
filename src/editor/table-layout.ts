import type { Node } from 'prosemirror-model'

/**
 * Part de chaque colonne dans la largeur du tableau ; la somme fait 1. Une colonne dont la
 * largeur n'a pas été réglée, par exemple parce qu'elle vient d'être ajoutée, prend la moyenne.
 */
export function columnShares(table: Node): number[] {
  const weights = table.firstChild!.children.map((cell) => (cell.attrs.colwidth?.[0] ?? null) as number | null)
  const known = weights.filter((weight) => weight !== null)
  const average = known.length ? known.reduce((sum, weight) => sum + weight, 0) / known.length : 1
  const filled = weights.map((weight) => weight ?? average)
  const total = filled.reduce((sum, weight) => sum + weight, 0)
  return filled.map((weight) => weight / total)
}

/**
 * Un long tableau commence tout de suite et se coupe entre deux lignes. Les autres restent entiers
 * tant qu'ils tiennent sur une page. L'écran et le PDF doivent suivre la même règle.
 */
export const isLongTable = (table: Node) => table.childCount > 25
