import type { Node } from 'prosemirror-model'
import { toLatex } from '../editor/latex'
import { findSketches, keyOf, type Drawing, type DrawingResult, type Sketch } from '../editor/latex-preview'
import { fingerprint } from '../editor/native'
import { listTargets } from '../editor/targets'
import { forTectonic } from '../editor/tectonic'
import type { TexFile } from '../editor/to-tex'
import { keepDrawings, recallDrawings } from './drawing-store'

/** Les réglages du fichier, prêts pour LaTeX. */
export const preambleOf = (doc: Node, tex: TexFile): string =>
  tex.native
    ? toLatex(doc.type.create(doc.attrs), undefined, tex.native.extra).source.split('\\begin{document}')[0]
    : forTectonic(tex.source.slice(0, tex.bodyStart).replace(/\\begin\{document\}$/, ''))

/** Le numéro de chaque élément, d'après le nom que lui donne le fichier. */
export const labelsOf = (doc: Node, tex: TexFile): Map<string, string> =>
  new Map(listTargets(doc).flatMap(({ id, number }) => (id && number ? [[tex.labels.get(id) ?? id, number] as const] : [])))

/** Le contenu d'un autre fichier peut changer sans que le dessin le sache. */
const READS_FILES = /\\(includegraphics|input|include|pgfplotstable\w*|csvreader|lstinputlisting)\b|\btable\b[^;]*\{[^{}]*\.\w+\}/

/** La clé sous laquelle un dessin se garde d'un jour à l'autre, ou `null` s'il ne faut pas le garder. */
function namer(doc: Node, tex: TexFile) {
  const preamble = fingerprint(preambleOf(doc, tex) + (tex.included ?? ''))
  const labels = labelsOf(doc, tex)
  return (sketch: Sketch) => {
    const latex = keyOf(sketch)
    if (READS_FILES.test(latex)) return null
    const cited = [...latex.matchAll(/ref\*?\s*\{([^{}]*)\}/g)].map(([, label]) => labels.get(label))
    return `${preamble}-${fingerprint(`${cited.join()}\n${latex}`)}-${latex.length}`
  }
}

/** Les schémas dessinés un autre jour : ils s'affichent dès l'ouverture. */
export async function knownDrawings(doc: Node, tex: TexFile): Promise<Map<string, DrawingResult>> {
  const nameOf = namer(doc, tex)
  const names = new Map(findSketches(doc, tex.latex).flatMap((sketch) => (nameOf(sketch) ? [[keyOf(sketch), nameOf(sketch)!] as const] : [])))
  const kept = await recallDrawings([...names.values()])
  return new Map([...names].flatMap(([key, name]) => (kept.has(name) ? [[key, kept.get(name)!] as const] : [])))
}

/** Garde des dessins neufs pour la prochaine ouverture. */
export function rememberDrawings(doc: Node, tex: TexFile, sketches: Sketch[], results: DrawingResult[]) {
  const nameOf = namer(doc, tex)
  const drawings = new Map<string, Drawing>()
  sketches.forEach((sketch, index) => {
    const name = nameOf(sketch)
    const result = results[index]
    if (name && result && result !== 'failed') drawings.set(name, result)
  })
  if (drawings.size) void keepDrawings(drawings)
}
