import { expect, it } from 'vitest'
import { schema } from './schema'
import { trialDocuments } from './trial'

it("emploie tout le schéma, pour que l'application livre tous les fichiers LaTeX utiles", () => {
  for (const doc of trialDocuments) {
    const used = new Set<string>()
    doc.descendants((node) => {
      used.add(node.type.name)
      for (const mark of node.marks) used.add(mark.type.name)
    })
    // Le bord d'un fichier n'écrit rien dans le PDF.
    const all = [...Object.keys(schema.nodes).filter((name) => name !== 'part_edge'), ...Object.keys(schema.marks)].filter((name) => name !== 'doc')
    expect([...used].sort()).toEqual(all.sort())
  }
})
