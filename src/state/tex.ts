import { invoke } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { imagePaths, readTex } from '../editor/from-tex'
import { readImage, type Picture } from '../editor/image'
import { schema } from '../editor/schema'
import type { Source } from '../editor/sources'
import type { TexFile } from '../editor/to-tex'

interface TexFiles {
  images: Record<string, string>
  sources: Source[]
}

/** Les fichiers que cite une commande, comme `\bibliography{a,b}`. */
const namesIn = (source: string, command: RegExp) =>
  [...source.matchAll(command)].flatMap(([, names]) => names.split(',').map((name) => name.trim()))

/** Lit un fichier `.tex`, avec ses images et ses sources. */
export async function openTex(path: string, source: string): Promise<{ doc: Node; tex: TexFile }> {
  const files = await invoke<TexFiles>('read_tex_files', {
    path,
    images: imagePaths(source),
    folders: [...source.matchAll(/\\graphicspath\s*\{((?:\s*\{[^{}]*\})+)\s*\}/g)].flatMap(([, list]) => list.match(/[^{}\s][^{}]*/g) ?? []),
    bibliographies: namesIn(source, /\\(?:bibliography|addbibresource)\s*(?:\[[^\]]*\])?\s*\{([^{}]*)\}/g),
  })
  const pictures = new Map<string, Picture>()
  const images = new Map<string, string>()
  await Promise.all(
    Object.entries(files.images).map(async ([name, data]) => {
      try {
        const bytes = Uint8Array.from(atob(data), (character) => character.charCodeAt(0))
        const picture = await readImage(new Blob([bytes], { type: bytes[0] === 0x89 ? 'image/png' : 'image/jpeg' }))
        pictures.set(name, picture)
        images.set(picture.src, name)
      } catch {
        // Une image illisible reste en LaTeX.
      }
    }),
  )
  const tex = readTex(source, { pictures, sources: files.sources })
  const blocks = tex.blocks.map(({ node }) => node)
  // Il faut pouvoir écrire après une image ou un bloc de code.
  if (!blocks.length || !blocks.at(-1)!.isTextblock || blocks.at(-1)!.type === schema.nodes.latex_block) blocks.push(schema.nodes.paragraph.create())
  const doc = schema.nodes.doc.create(tex.settings, blocks)
  doc.check()
  return { doc, tex: { ...tex, source, images } }
}
