import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { editor } from '../editor/editor.svelte'
import { measureProbe, probeLatex, type PdfPage } from '../editor/layout-probe'
import { fingerprint } from '../editor/native'
import { layoutOf, type PageLayout } from '../editor/page-layout'
import type { TexFile } from '../editor/to-tex'
import { keep, recall } from './drawing-store'
import { preambleOf } from './known-drawings'
import { latexWork } from './latex-work.svelte'
import { isTrusted } from './trust'

/** À changer quand la mesure change : les anciennes ne valent plus rien. */
const VERSION = 3

const nameOf = (preamble: string, tex: TexFile) => `layout-${VERSION}-${fingerprint(preamble + (tex.included ?? ''))}-${preamble.length}`

/** Le document, avec la mise en page que LaTeX a mesurée un autre jour. */
export async function withKnownLayout(doc: Node, tex: TexFile): Promise<Node> {
  if (tex.native) return doc
  const name = nameOf(preambleOf(doc, tex), tex)
  const layout = (await recall<PageLayout>([name])).get(name)
  return layout ? doc.type.create({ ...doc.attrs, layout }, doc.content) : doc
}

async function readPages(data: ArrayBuffer): Promise<PdfPage[]> {
  const { openPdf } = await import('../ui/pdf-reader')
  const pdf = await openPdf(new Uint8Array(data), { fontExtraProperties: true })
  const pages: PdfPage[] = []
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number)
    const { items } = await page.getTextContent()
    // Les noms des polices n'arrivent qu'avec le dessin de la page.
    await page.getOperatorList()
    pages.push({
      height: page.view[3] - page.view[1],
      texts: items.flatMap((item) => {
        if (!('str' in item) || !item.str.trim()) return []
        const font = page.commonObjs.has(item.fontName) ? (page.commonObjs.get(item.fontName) as { name?: string }).name : ''
        const [, , , size, x, y] = item.transform as number[]
        return [{ text: item.str, x, y, width: item.width, size: Math.abs(size), font: font ?? '' }]
      }),
    })
  }
  return pages
}

const measured = new Set<string>()

/** Fait mesurer par LaTeX la mise en page du fichier ouvert, si son auteur est déjà de confiance. */
export async function measureLayout(tex: TexFile, path: string | null) {
  const { document: doc } = editor
  const guess = layoutOf(doc.attrs)
  if (!isTauri() || tex.native || !guess || guess.isMeasured || !(await isTrusted(path, tex, doc, false))) return
  const preamble = preambleOf(doc, tex)
  const name = nameOf(preamble, tex)
  // Un essai raté le resterait.
  if (measured.has(name)) return
  measured.add(name)
  try {
    const pages = await latexWork.during(invoke<ArrayBuffer>('draw_latex', { latex: probeLatex(preamble), texFile: path }).then(readPages))
    const layout = measureProbe(pages, guess, doc.attrs.hasChapters)
    if (!layout) return
    void keep(new Map([[name, layout]]))
    // Un autre document a pu s'ouvrir entre-temps.
    if (layoutOf(editor.document.attrs) === guess) editor.applyLayout(layout)
  } catch (error) {
    console.warn(error)
  }
}
