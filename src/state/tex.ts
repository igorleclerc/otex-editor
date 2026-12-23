import { invoke } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { imagePaths, readTex } from '../editor/from-tex'
import { readImage, type Picture } from '../editor/image'
import { readNative } from '../editor/native'
import { schema } from '../editor/schema'
import { fillEmptyParts, joinParts } from '../editor/parts'
import type { Source } from '../editor/sources'
import { bibliographyFiles, includedFiles } from '../editor/tectonic'
import type { TexFile } from '../editor/to-tex'

interface TexFiles {
  sources: Source[]
  included: string
}

/** Assez fin pour un écran dense et une image de la largeur de la page. */
const PDF_IMAGE_WIDTH = 1600

/** La première page d'un PDF, comme LaTeX la mettrait dans le document. Le fichier de l'auteur reste celui du document. */
async function drawPdf(bytes: Uint8Array): Promise<Picture> {
  const { openPdf } = await import('../ui/pdf-reader')
  const pdf = await openPdf(bytes)
  try {
    const page = await pdf.getPage(1)
    const { width, height } = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(4, PDF_IMAGE_WIDTH / Math.max(width, height)) })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    // Pour l'écran, pdf.js attendrait que la fenêtre soit visible : au lancement, elle est encore cachée.
    await page.render({ canvas, viewport, intent: 'print', background: 'transparent' }).promise
    // Sa taille naturelle est celle de la page, en points.
    return { src: canvas.toDataURL('image/png'), pixelWidth: Math.round(width), pixelHeight: Math.round(height) }
  } finally {
    void pdf.loadingTask.destroy()
  }
}

/** Lit un fichier `.tex`, avec ses images et ses sources. Une copie de secours connaît déjà les siennes. */
export async function openTex(path: string, file: string, sources?: Source[] | null): Promise<{ doc: Node; tex: TexFile }> {
  // OTex écrit toujours ses propres documents en un seul fichier.
  const isNative = !!readNative(file, new Map())
  const { source, parts } = isNative ? { source: file, parts: [] } : await joinParts(file, (names) => invoke('read_tex_parts', { path, names }))
  const files = await invoke<TexFiles>('read_tex_files', {
    path,
    bibliographies: bibliographyFiles(source),
    included: includedFiles(source),
  })
  const folders = [...source.matchAll(/\\graphicspath\s*\{((?:\s*\{[^{}]*\})+)\s*\}/g)].flatMap(([, list]) => list.match(/[^{}\s][^{}]*/g) ?? [])
  const pictures = new Map<string, Picture>()
  const images = new Map<string, string>()
  await Promise.all(
    imagePaths(source).map(async (name) => {
      try {
        const bytes = new Uint8Array(await invoke<ArrayBuffer>('read_tex_image', { path, name, folders }))
        const isPdf = bytes[0] === 0x25 && bytes[1] === 0x50
        const picture = isPdf ? await drawPdf(bytes) : await readImage(new Blob([bytes], { type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg' }))
        pictures.set(name, picture)
        images.set(picture.src, name)
      } catch {
        // Une image absente ou illisible reste en LaTeX.
      }
    }),
  )
  const tex = readTex(source, { pictures, sources: sources ?? files.sources, included: files.included, parts })
  const blocks = fillEmptyParts(tex.blocks.map(({ node }) => node))
  // Il faut pouvoir écrire après une image ou un bloc de code.
  if (!blocks.length || !blocks.at(-1)!.isTextblock || blocks.at(-1)!.type === schema.nodes.latex_block) blocks.push(schema.nodes.paragraph.create())
  const doc = schema.nodes.doc.create(tex.settings, blocks)
  doc.check()
  return { doc, tex: { ...tex, source, images } }
}
