import { invoke, isTauri } from '@tauri-apps/api/core'
import { sketchesToLatex, type DrawingResult, type Sketch } from '../editor/latex-preview'
import { editor } from '../editor/editor.svelte'
import { session } from './document.svelte'
import { labelsOf, preambleOf, rememberDrawings } from './known-drawings'
import { latexWork } from './latex-work.svelte'
import { measureLayout } from './page-layout'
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
  let data: ArrayBuffer
  try {
    data = await invoke<ArrayBuffer>('draw_latex', { latex: sketchesToLatex(preambleOf(doc, tex), sketches, labelsOf(doc, tex)), texFile: path })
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
  const { tex, path } = session
  if (!isTauri() || !tex || (path && refused.has(path))) return null
  // La question attend que la page soit visible : la poser plus tôt retarderait l'ouverture d'un long document.
  while (session.opening !== null && !(await isTrusted(path, tex, editor.document, false))) await new Promise((resolve) => setTimeout(resolve, 50))
  if (session.tex !== tex) return null
  if (!(await isTrusted(path, tex, editor.document))) {
    if (path) refused.add(path)
    return null
  }
  const { document: doc } = editor
  // Si l'auteur vient d'être accepté.
  await measureLayout(tex, path)
  const results = await latexWork.during(compileApart(sketches))
  rememberDrawings(doc, tex, sketches, results)
  return results
}
