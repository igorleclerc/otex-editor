import { describe as suite, expect, it } from 'vitest'
import { readTex } from './from-tex'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { closeLatex, findSketches, latexPreviews, openLatex, revealLatex, selectLatexBeside, sketchesToLatex } from './latex-preview'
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
    const [first, equation, second, ...others] = findSketches(doc)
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

suite('code des blocs LaTeX', () => {
  const start = () => {
    const doc = open('Avant.\n\n\\begin{titlepage}Titre\\end{titlepage}\n\nAprès.')
    return EditorState.create({ doc, plugins: [latexPreviews(async () => null)] })
  }
  const run = (state: EditorState, command: Command) => {
    let next = state
    expect(command(state, (tr) => (next = state.apply(tr)))).toBe(true)
    return next
  }
  const at = (state: EditorState, pos: number) => state.apply(state.tr.setSelection(TextSelection.create(state.doc, pos)))
  const block = 8

  it('ne se montre que si on le demande', () => {
    const near = at(start(), block + 3)
    expect(near.selection).toBeInstanceOf(NodeSelection)
    const opened = run(near, openLatex)
    expect(opened.selection.from).toBe(block + 1)
    // Le curseur se déplace ensuite librement dans le code.
    expect(at(opened, block + 5).selection).toBeInstanceOf(TextSelection)
    expect(run(opened, closeLatex).selection).toBeInstanceOf(NodeSelection)
    const typed = opened.apply(opened.tr.insertText('Un mot', 1))
    expect(typed.selection).toBeInstanceOf(TextSelection)
    expect(at(at(opened, 1), block + 5).selection).toBeInstanceOf(NodeSelection)
  })

  it('reste caché quand le navigateur y sélectionne du texte', () => {
    const select = (state: EditorState) => state.tr.setSelection(TextSelection.create(state.doc, block + 2, block + 9))
    expect(start().apply(select(start())).selection).toBeInstanceOf(NodeSelection)
    // Un résultat de recherche, lui, se montre dans le code.
    expect(start().apply(revealLatex(select(start()))).selection).toBeInstanceOf(TextSelection)
  })

  it('n’avale pas le texte voisin quand on efface', () => {
    const state = start()
    const after = block + state.doc.child(1).nodeSize
    expect(run(at(state, after + 1), selectLatexBeside(-1)).selection.from).toBe(block)
    expect(run(at(state, block - 1), selectLatexBeside(1)).selection.from).toBe(block)
  })
})
