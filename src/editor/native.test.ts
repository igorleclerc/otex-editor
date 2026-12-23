import type { Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { readTex } from './from-tex'
import type { Picture } from './image'
import { sampleDocument } from './sample'
import { schema } from './schema'
import { createDocument, TEMPLATES, type TemplateId } from './templates'
import { newTexFile, writeTex, type TexFile } from './to-tex'
import { trialDocuments } from './trial'

const { nodes } = schema

/** Les images telles que l'application les retrouve à côté du fichier. */
function picturesOf(doc: Node, file: TexFile) {
  const known = new Map<string, Picture>()
  doc.descendants(({ type, attrs }) => void (type === nodes.figure && known.set(attrs.src, attrs as Picture)))
  for (const logo of doc.attrs.titlePage?.logos ?? []) known.set(logo.src, logo)
  return new Map(
    writeTex(doc, file).images.map(({ path, data }) => {
      const src = [...known.keys()].find((src) => src.endsWith(`,${data}`))!
      return [path, known.get(src)!]
    }),
  )
}

function reopen(source: string, doc: Node, pictures = picturesOf(doc, newTexFile(doc))) {
  const tex = readTex(source, { pictures, sources: doc.attrs.sources })
  const file: TexFile = { ...tex, source, images: new Map() }
  return { file, doc: nodes.doc.create(tex.settings, tex.blocks.map(({ node }) => node)) }
}

/** Les lignes vides de la fin ne s'enregistrent pas. */
function withoutEnd(doc: Node) {
  const children = [...doc.children]
  while (children.at(-1)?.type === nodes.paragraph && !children.at(-1)!.childCount) children.pop()
  return nodes.doc.create(doc.attrs, children).toJSON()
}

describe('fichiers .tex créés par OTex', () => {
  const documents: [string, Node][] = [
    ...(Object.keys(TEMPLATES) as TemplateId[]).map((id): [string, Node] => [id, createDocument(id, 'fr')]),
    ['visite', sampleDocument],
    ...trialDocuments.map((doc, index): [string, Node] => [`essai ${index}`, doc]),
  ]
  it.each(documents)('se rouvrent à l’identique : %s', (_, doc) => {
    const { source } = writeTex(doc, newTexFile(doc))
    const opened = reopen(source, doc)
    expect(opened.file.native).toEqual({ extra: '' })
    expect(withoutEnd(opened.doc)).toEqual(withoutEnd(doc))
    expect(writeTex(opened.doc, opened.file).source).toBe(source)
  })

  it('gardent ce que l’auteur ajoute, et ses réglages', () => {
    const doc = createDocument('report', 'fr')
    const { source } = writeTex(doc, newTexFile(doc))
    const changed = source.replace('\\begin{document}', '\\usepackage{tikz}\n\\begin{document}').replace('\n\\chapter{', '\n% note\n\\chapter{')
    const opened = reopen(changed, doc)
    expect(opened.file.native).toEqual({ extra: '\\usepackage{tikz}\n' })
    const larger = nodes.doc.create({ ...opened.doc.attrs, fontSize: 14 }, opened.doc.content)
    const saved = writeTex(larger, opened.file).source
    expect(saved).toContain('\\usepackage{tikz}\n\\begin{document}')
    expect(saved).toContain('% note\n\\chapter')
    expect(reopen(saved, doc).doc.attrs.fontSize).toBe(14)
  })

  it('deviennent des .tex ordinaires si leur préambule est modifié', () => {
    const doc = createDocument('blank', 'fr')
    const { source } = writeTex(doc, newTexFile(doc))
    const changed = source.replace('\\parindent}{0pt}', '\\parindent}{1cm}')
    const opened = reopen(changed, doc)
    expect(opened.file.native).toBeUndefined()
    expect(writeTex(opened.doc, opened.file).source).toBe(changed)
  })

  it('ne croient plus une description dont le LaTeX a changé', () => {
    const table = nodes.doc.create(null, trialDocuments[0].children.filter(({ type }) => type === nodes.table_figure))
    const { source } = writeTex(table, newTexFile(table))
    expect(source).toContain('\n% otex:')
    const at = source.lastIndexOf('\\begin{document}')
    const changed = source.slice(0, at) + source.slice(at).replace('\\caption{', '\\caption{Nouveau ')
    expect(reopen(changed, table).doc.firstChild!.textContent).toContain('Nouveau')
  })
})
