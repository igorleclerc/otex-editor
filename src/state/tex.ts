import { invoke } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { imagePaths, readTex } from '../editor/from-tex'
import { readImage, type Picture } from '../editor/image'
import { schema } from '../editor/schema'
import type { Source } from '../editor/sources'
import { bibliographyFiles, includedFiles } from '../editor/tectonic'
import type { TexFile } from '../editor/to-tex'

interface TexFiles {
  sources: Source[]
  included: string
}

/** Lit un fichier `.tex`, avec ses images et ses sources. Une copie de secours connaît déjà les siennes. */
export async function openTex(path: string, source: string, sources?: Source[] | null): Promise<{ doc: Node; tex: TexFile }> {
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
        const picture = await readImage(new Blob([bytes], { type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg' }))
        pictures.set(name, picture)
        images.set(picture.src, name)
      } catch {
        // Une image absente ou illisible reste en LaTeX.
      }
    }),
  )
  const tex = readTex(source, { pictures, sources: sources ?? files.sources, included: files.included })
  const blocks = tex.blocks.map(({ node }) => node)
  // Il faut pouvoir écrire après une image ou un bloc de code.
  if (!blocks.length || !blocks.at(-1)!.isTextblock || blocks.at(-1)!.type === schema.nodes.latex_block) blocks.push(schema.nodes.paragraph.create())
  const doc = schema.nodes.doc.create(tex.settings, blocks)
  doc.check()
  return { doc, tex: { ...tex, source, images } }
}
