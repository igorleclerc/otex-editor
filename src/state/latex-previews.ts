import { invoke, isTauri } from '@tauri-apps/api/core'
import { sketchesToLatex, type DrawingResult, type Sketch } from '../editor/latex-preview'
import { toLatex } from '../editor/latex'
import { listTargets } from '../editor/targets'
import { forTectonic } from '../editor/tectonic'
import { editor } from '../editor/editor.svelte'
import { session } from './document.svelte'
import { isTrusted } from './trust'

/** Un bloc qui n'est qu'un réglage donne une page presque vide. */
const EMPTY = 7
/** Netteté des images, pour les écrans à haute densité et le zoom. */
const SCALE = 3

/** Renvoie `null` si l'auteur n'est pas de confiance ou si LaTeX échoue. */
async function compile(sketches: Sketch[]): Promise<DrawingResult[] | null> {
  const { tex, path } = session
  if (!tex) return null
  const doc = editor.document
  const labels = new Map(
    listTargets(doc).flatMap(({ id, number }) => (id && number ? [[tex.labels.get(id) ?? id, number] as const] : [])),
  )
  const preamble = tex.native
    ? toLatex(doc.type.create(doc.attrs), undefined, tex.native.extra).source.split('\\begin{document}')[0]
    : forTectonic(tex.source.slice(0, tex.bodyStart).replace(/\\begin\{document\}$/, ''))
  let data: ArrayBuffer
  try {
    data = await invoke<ArrayBuffer>('draw_latex', { latex: sketchesToLatex(preamble, sketches, labels), texFile: path })
  } catch (error) {
    console.warn(error)
    return null
  }
  const { openPdf } = await import('../ui/pdf-reader')
  const pdf = await openPdf(new Uint8Array(data))
  // Une erreur dans un bloc peut en avaler un autre : on ne saurait plus lequel est lequel.
  if (pdf.numPages !== sketches.length) return null
  const drawings: DrawingResult[] = []
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number)
    const viewport = page.getViewport({ scale: SCALE })
    if (viewport.height <= EMPTY * SCALE) {
      drawings.push(null)
      continue
    }
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(viewport.width)
    canvas.height = Math.round(viewport.height)
    await page.render({ canvas, viewport }).promise
    drawings.push({ src: canvas.toDataURL('image/png'), ratio: viewport.height / viewport.width })
  }
  return drawings
}

/** Les dossiers que l'utilisateur a refusés : la question ne revient que s'il demande le PDF. */
const refused = new Set<string>()

/** Un bloc fautif peut faire échouer les autres : le groupe est partagé en deux jusqu'à le trouver. */
async function compileApart(sketches: Sketch[]): Promise<DrawingResult[]> {
  const together = await compile(sketches)
  if (together) return together
  if (sketches.length === 1) return ['failed']
  const middle = sketches.length >> 1
  return [...(await compileApart(sketches.slice(0, middle))), ...(await compileApart(sketches.slice(middle)))]
}

export async function drawLatex(sketches: Sketch[]): Promise<DrawingResult[] | null> {
  const { tex, origin } = session
  if (!isTauri() || !tex || (origin && refused.has(origin))) return null
  if (!(await isTrusted(origin, tex, editor.document))) {
    if (origin) refused.add(origin)
    return null
  }
  return compileApart(sketches)
}
