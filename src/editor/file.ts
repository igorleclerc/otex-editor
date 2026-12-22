import type { Node } from 'prosemirror-model'
import { DEFAULT_BANDS, EMPTY_BAND } from './bands'
import { schema } from './schema'

const FORMAT = 'otex'
/** À augmenter quand une version plus ancienne de l'application ne saurait plus lire le fichier. */
const VERSION = 12

export function serializeDocument(doc: Node): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, document: doc.toJSON() }, null, 1)
}

/** Met à jour un document écrit par une version plus ancienne. */
function upgrade(document: { attrs?: object } | undefined, version: number) {
  const { pageNumbers, ...attrs } = (document?.attrs ?? {}) as { pageNumbers?: boolean }
  // Avant les en-têtes, un seul réglage portait sur le numéro en bas de page.
  if (version >= 12 || pageNumbers !== false) return document
  return { ...document, attrs: { ...attrs, bands: { ...DEFAULT_BANDS, footer: EMPTY_BAND } } }
}

/** Lit le contenu d'un fichier `.otex`. Lève une erreur à montrer telle quelle à l'utilisateur. */
export function parseDocument(contents: string): Node {
  let file
  try {
    file = JSON.parse(contents)
  } catch {
    throw new Error("Ce fichier n'est pas un document OTex, ou il est abîmé.")
  }
  if (file?.format !== FORMAT || typeof file.version !== 'number') {
    throw new Error("Ce fichier n'est pas un document OTex.")
  }
  if (file.version > VERSION) {
    throw new Error("Ce document vient d'une version plus récente d'OTex Editor. Mettez l'application à jour.")
  }
  try {
    const doc = schema.nodeFromJSON(upgrade(file.document, file.version))
    doc.check()
    if (doc.type !== schema.topNodeType) throw new Error()
    return doc
  } catch {
    throw new Error('Ce document est abîmé : son contenu ne peut pas être lu.')
  }
}
