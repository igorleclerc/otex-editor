import { describe as suite, expect, it } from 'vitest'
import { readTex } from './from-tex'
import { findSketches, sketchesToLatex } from './latex-preview'
import { schema } from './schema'
import { labelId, targetsById } from './targets'
import { bibliographyFiles, forTectonic } from './tectonic'

const { nodes } = schema
const open = (body: string) => {
  const tex = readTex(`\\documentclass{report}\n\\begin{document}\n${body}\n\\end{document}`, { pictures: new Map(), sources: [] })
  return nodes.doc.create(tex.settings, tex.blocks.map(({ node }) => node))
}
const DRAWING = String.raw`\begin{figure}\begin{tikzpicture}\draw (0,0);\end{tikzpicture}\caption{A}\label{fig:A}\end{figure}`

suite('aperçu des blocs LaTeX', () => {
  it('donne à chaque bloc les numéros et les commandes qui le précèdent', () => {
    const doc = open(String.raw`\chapter{Un}
\newcommand{\rouge}{red}

${DRAWING}

\begin{equation}\weird{x}\end{equation}

${DRAWING}

\bibliographystyle{plain}`)
    const [first, equation, second, ...others] = [...findSketches(doc).values()]
    expect(others).toEqual([])
    expect(first.setup).toContain('\\newcommand{\\rouge}{red}')
    expect(first.setup).toContain('\\setcounter{chapter}{1}')
    expect(first.setup).toContain('\\setcounter{figure}{0}')
    expect(equation.latex).toContain('\\weird')
    expect(second.setup).toContain('\\setcounter{figure}{1}')
    expect(second.setup).toContain('\\setcounter{equation}{1}')
    expect(sketchesToLatex('', [first, second], new Map()).match(/\\otexship\n/g)).toHaveLength(2)
  })

  it('numérote les éléments des blocs pour y renvoyer', () => {
    const doc = open(`\\chapter{Un}\n\nVoir \\ref{fig:A}.\n\n${DRAWING}`)
    expect(targetsById(doc).get(labelId('fig:A'))).toMatchObject({ kind: 'figure', number: '1.1', label: 'fig:A' })
    expect(doc.child(1).child(1).attrs.target).toBe(labelId('fig:A'))
  })
})

suite('adaptation à Tectonic', () => {
  it('remplace Biber par BibTeX', () => {
    expect(forTectonic('\\usepackage{biblatex}')).toBe('\\usepackage[backend=bibtex]{biblatex}')
    expect(forTectonic('\\usepackage[backend=biber, style=apa,\n]{biblatex}')).toBe('\\usepackage[style=apa,backend=bibtex]{biblatex}')
  })

  it('garde les signes que le codage T1 ferait disparaître', () => {
    const line = '\\usepackage[utf8,T1]{fontenc}'
    expect(forTectonic(`a\n${line}\nb`)).toBe('a\n\nb')
    expect(forTectonic(`${line}\n\\usepackage{mathptmx}`)).toContain('œ{\\oe{}}')
  })

  it('trouve les fichiers de sources', () => {
    expect(bibliographyFiles('% \\addbibresource{non.bib}\n\\addbibresource{a.bib}\n\\bibliography{b, c}')).toEqual(['a.bib', 'b', 'c'])
  })
})
