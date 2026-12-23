import { isFullPage } from './latex-preview'
import type { Node } from 'prosemirror-model'

/** Le numéro que LaTeX écrit sur une page, et celui de la dernière. */
export interface PageName {
  label: string
  last: string
  /** La page n'a ni en-tête ni pied. */
  isBare: boolean
}

type Style = 'arabic' | 'roman' | 'Roman' | 'alph' | 'Alph'

const ROMAN = [[1000, 'm'], [900, 'cm'], [500, 'd'], [400, 'cd'], [100, 'c'], [90, 'xc'], [50, 'l'], [40, 'xl'], [10, 'x'], [9, 'ix'], [5, 'v'], [4, 'iv'], [1, 'i']] as const

function write(number: number, style: Style): string {
  if (style === 'arabic' || number < 1) return String(number)
  if (/alph/i.test(style)) {
    const letter = String.fromCharCode(96 + ((number - 1) % 26) + 1)
    return style === 'Alph' ? letter.toUpperCase() : letter
  }
  let rest = number
  let text = ''
  for (const [value, sign] of ROMAN) {
    for (; rest >= value; rest -= value) text += sign
  }
  return style === 'Roman' ? text.toUpperCase() : text
}

/** Les numéros des pages. Un fichier `.tex` peut repartir de 1 après la page de garde, ou compter en chiffres romains. */
export function pageNames(doc: Node, pageOf: (pos: number) => number, pages: number): PageName[] {
  const changes = new Map<number, { number?: number; style?: Style; isBare?: boolean }>()
  const change = (page: number, value: { number?: number; style?: Style; isBare?: boolean }) =>
    changes.set(page, { ...changes.get(page), ...value })
  if (doc.attrs.layout) {
    doc.descendants((node, pos) => {
      const latex = node.type.name === 'latex_block' ? node.textContent : node.type.name === 'latex_inline' ? (node.attrs.latex as string) : null
      if (latex === null) return node.type.name !== 'heading'
      const isTitle = isFullPage(node)
      if (isTitle || /\\(setcounter\s*\{page\}|pagenumbering|thispagestyle)/.test(latex)) {
        const page = pageOf(pos)
        if (isTitle) {
          change(page, { isBare: true })
          change(page + 1, { number: 1 })
        }
        const [, number] = /\\setcounter\s*\{page\}\s*\{(\d+)\}/.exec(latex) ?? []
        const [, style] = /\\pagenumbering\s*\{(arabic|roman|Roman|alph|Alph)\}/.exec(latex) ?? []
        if (style) change(page, { style: style as Style, number: 1 })
        if (number && !isTitle) change(page, { number: Number(number) })
        if (/\\thispagestyle\s*\{empty\}/.test(latex)) change(page, { isBare: true })
      }
      return false
    })
  }
  let number = 0
  let style: Style = 'arabic'
  const labels = Array.from({ length: pages }, (_, index) => {
    const now = changes.get(index + 1)
    number = now?.number ?? number + 1
    style = now?.style ?? style
    return { label: write(number, style), isBare: now?.isBare ?? false }
  })
  const last = labels.at(-1)?.label ?? ''
  return labels.map((name) => ({ ...name, last }))
}
