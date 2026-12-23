import type { Node } from 'prosemirror-model'
import { schema } from './schema'

/** Pour les tests : le document passe par le JSON, comme dans le presse-papiers, et chaque réglage est vérifié. */
export const toJson = (doc: Node): string => JSON.stringify(doc.toJSON(), null, 1)

export function fromJson(json: string): Node {
  const doc = schema.nodeFromJSON(JSON.parse(json))
  doc.check()
  return doc
}
