import type { Node } from 'prosemirror-model'
import { fillEmptyParts } from './parts'
import { schema } from './schema'
import { newTexFile, type TexFile } from './to-tex'

const { nodes } = schema

/** Ce qu'un modèle reprend du document, en plus de ses réglages. */
export type Kept = 'all' | 'headings' | 'settings'

/** Dans un `.tex` venu d'ailleurs, la page de garde et le découpage du livre sont des commandes. */
const TITLE = /\\(maketitle|begin\{titlepage\})/
const STRUCTURE = /\\(maketitle|begin\{titlepage\}|(front|main|back)matter\b|appendix\b)/

const isLatex = (node: Node, pattern: RegExp) => node.type === nodes.latex_block && pattern.test(node.textContent)

/** Ce qui renvoie au texte n'a plus de sens sans lui. */
function withoutReferences(heading: Node): Node {
  const isKept = ({ type }: Node) => type !== nodes.footnote && type !== nodes.citation && type !== nodes.cross_reference
  // Un titre intact doit rester le même objet : il sera recopié à l'identique.
  return heading.children.every(isKept) ? heading : heading.type.create(heading.attrs, heading.children.filter(isKept), heading.marks)
}

/** Le document sans ce que le modèle ne garde pas. */
export function keepOnly(doc: Node, kept: Kept, { native }: Pick<TexFile, 'native'>): Node {
  if (kept === 'all') return doc
  // Les sources d'un `.tex` venu d'ailleurs restent dans son propre fichier `.bib`.
  const attrs = native ? { ...doc.attrs, sources: [] } : doc.attrs
  const empty = nodes.paragraph.create()
  if (kept === 'settings') return nodes.doc.create(attrs, [...doc.children.filter((node) => isLatex(node, TITLE)), empty])

  const structure = [nodes.heading, nodes.contents, nodes.bibliography, nodes.page_break, nodes.part_edge]
  const blocks: Node[] = []
  for (const node of doc.children) {
    if (node.type === nodes.heading) blocks.push(withoutReferences(node))
    else if (structure.includes(node.type) || isLatex(node, STRUCTURE)) blocks.push(node)
    // Une seule ligne vide remplace tout le texte d'une partie.
    else if (blocks.at(-1) !== empty) blocks.push(empty)
  }
  if (blocks.at(-1) !== empty) blocks.push(empty)
  return nodes.doc.create(attrs, fillEmptyParts(blocks))
}

/** Un document d'OTex qui n'a pas encore de fichier, avec les commandes que l'auteur a ajoutées lui-même. */
export const unsavedTex = (doc: Node, { native, latex, labels }: TexFile): TexFile => ({ ...newTexFile(doc), native, latex, labels })

/** Assez pour remplir une page. */
const PREVIEW_BLOCKS = 30

/** Le début du document, pour le dessiner sans l'ouvrir. */
export function startOf(doc: Node): Node {
  const blocks = doc.children.filter(({ type }) => type !== nodes.part_edge).slice(0, PREVIEW_BLOCKS)
  return nodes.doc.create({ ...doc.attrs, sources: [] }, blocks.length ? blocks : nodes.paragraph.create())
}
