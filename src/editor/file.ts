import type { Node } from 'prosemirror-model'
import { schema } from './schema'

const FORMAT = 'otex'
/** À augmenter quand une version plus ancienne de l'application ne saurait plus lire le fichier. */
const VERSION = 11

export function serializeDocument(doc: Node): string {
  return JSON.stringify({ format: FORMAT, version: VERSION, document: doc.toJSON() }, null, 1)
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
    const doc = schema.nodeFromJSON(file.document)
    doc.check()
    if (doc.type !== schema.topNodeType) throw new Error()
    return doc
  } catch {
    throw new Error('Ce document est abîmé : son contenu ne peut pas être lu.')
  }
}
