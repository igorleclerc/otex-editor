import type { Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { readTex } from './from-tex'
import { keepOnly, startOf, unsavedTex, type Kept } from './own-templates'
import { schema } from './schema'
import { newTexFile, writeTex, type TexFile } from './to-tex'

const { nodes } = schema

function read(source: string): { doc: Node; tex: TexFile } {
  const found = readTex(source, { pictures: new Map(), sources: [] })
  return { doc: nodes.doc.create(found.settings, found.blocks.map(({ node }) => node)), tex: { ...found, source, images: new Map() } }
}
const namesOf = (doc: Node) => doc.children.map(({ type }) => type.name)

const text = (value: string) => nodes.paragraph.create(null, schema.text(value))
const heading = (value: string, ...rest: Node[]) => nodes.heading.create({ level: 1 }, [schema.text(value), ...rest])
const SOURCES = [{ key: 'a', type: 'book', title: 'A' }]
const DOC = nodes.doc.create({ sources: SOURCES, fontSize: 11 }, [
  heading('Sommaire'),
  nodes.contents.create({ kind: 'headings' }),
  nodes.page_break.create(),
  heading('Un', nodes.footnote.create(null, schema.text('note'))),
  text('Du texte.'),
  text('Encore.'),
  heading('Deux'),
])

describe('modèles de l’utilisateur', () => {
  it('ne gardent que ce qui est demandé', () => {
    const tex = newTexFile(DOC)
    expect(keepOnly(DOC, 'all', tex)).toBe(DOC)
    const headings = keepOnly(DOC, 'headings', tex)
    expect(namesOf(headings)).toEqual(['heading', 'contents', 'page_break', 'heading', 'paragraph', 'heading', 'paragraph'])
    expect(headings.textContent).toBe('SommaireUnDeux')
    expect(headings.attrs).toMatchObject({ sources: [], fontSize: 11 })
    const settings = keepOnly(DOC, 'settings', tex)
    expect(namesOf(settings)).toEqual(['paragraph'])
    expect(settings.attrs.fontSize).toBe(11)
  })

  it('se relisent tels qu’ils ont été enregistrés, avec les commandes de l’auteur', () => {
    const tex = { ...newTexFile(DOC), native: { extra: '\\newcommand{\\moi}{Moi}\n' } }
    for (const kept of ['headings', 'settings'] satisfies Kept[]) {
      const doc = keepOnly(DOC, kept, tex)
      const { source, needsFolder } = writeTex(doc, unsavedTex(doc, tex))
      const again = read(source)
      expect(needsFolder).toBe(false)
      expect(again.tex.native).toEqual(tex.native)
      expect(again.doc.attrs).toEqual(doc.attrs)
      expect(again.doc.textContent).toBe(doc.textContent)
      const created = writeTex(again.doc, unsavedTex(again.doc, again.tex)).source
      expect(created).toBe(source)
    }
  })

  it('gardent le préambule et la page de garde d’un .tex venu d’ailleurs', () => {
    const { doc, tex } = read(String.raw`\documentclass{maison}
\title{Essai}
\begin{document}
\maketitle
\section{Un}\label{sec:un}
Du texte.

\begin{verbatim}
code
\end{verbatim}
\appendix
\section{Deux}
Fin.
\end{document}
`)
    const written = (kept: Kept) => writeTex(keepOnly(doc, kept, tex), tex)
    expect(written('all').source).toBe(tex.source)
    const headings = written('headings')
    expect(headings.needsFolder).toBe(true)
    for (const part of ['\\documentclass{maison}\n\\title{Essai}', '\\maketitle', '\\section{Un}\\label{sec:un}', '\\appendix', '\\section{Deux}']) {
      expect(headings.source).toContain(part)
    }
    expect(headings.source).not.toMatch(/texte|verbatim|Fin/)
    expect(written('settings').source).toMatch(/\\begin\{document\}\s*\\maketitle\s*\\end\{document\}/)
  })

  it('ont une vignette courte, sans les sources', () => {
    const long = nodes.doc.create({ sources: SOURCES }, Array.from({ length: 200 }, () => text('a')))
    expect(startOf(long).childCount).toBeLessThan(50)
    expect(startOf(long).attrs.sources).toEqual([])
  })
})
