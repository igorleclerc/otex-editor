/** Ce qu'on choisit d'imprimer. Les pages sont numérotées comme dans le PDF : la page de garde est la première. */
export interface PrintChoice {
  which: 'all' | 'current' | 'some'
  current: number
  /** Les pages écrites à la main, comme « 1, 3-8 ». */
  range: string
  /** Faux pour laisser la page de garde de côté. */
  withTitlePage: boolean
}

/** Les pages d'un texte comme « 1, 3-8 », dans l'ordre du document. `null` si le texte ne se comprend pas. */
export function parsePages(text: string, count: number): number[] | null {
  const pages = new Set<number>()
  for (const part of text.split(/[,;]/)) {
    if (!part.trim()) continue
    const [, first, dash, last] = /^\s*(\d+)\s*(?:([-–—])\s*(\d*)\s*)?$/.exec(part) ?? []
    if (!first) return null
    // « 5- » va jusqu'à la fin.
    const [from, to] = [Number(first), dash ? Number(last || count) : Number(first)]
    if (from > to && last) return null
    for (let page = Math.max(1, from); page <= Math.min(to, count); page++) pages.add(page)
  }
  return [...pages].sort((a, b) => a - b)
}

export function pagesToPrint({ which, current, range, withTitlePage }: PrintChoice, count: number): number[] | null {
  const all = Array.from({ length: count }, (_, i) => i + 1)
  if (which === 'current') return [Math.max(1, Math.min(current, count))]
  const pages = which === 'all' ? all : parsePages(range, count)
  return pages && (withTitlePage ? pages : pages.filter((page) => page !== 1))
}

/** Répartit les pages sur les feuilles. */
export const toSheets = (pages: number[], perSheet: number): number[][] =>
  Array.from({ length: Math.ceil(pages.length / perSheet) }, (_, i) => pages.slice(i * perSheet, (i + 1) * perSheet))
