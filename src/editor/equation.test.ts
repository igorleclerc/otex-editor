import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { activeEquation, placeEquation, setEquation } from './equation'
import { toLatex } from './latex'
import { mathError, PALETTES } from './math'
import { getNumbers } from './outline'
import { schema } from './schema'

const p = (text = '') => schema.node('paragraph', null, text ? schema.text(text) : undefined)
const doc = (...blocks: ReturnType<typeof p>[]) => schema.node('doc', null, blocks)
const at = (root: ReturnType<typeof doc>, from: number, to = from) => {
  const state = EditorState.create({ doc: root })
  return state.apply(state.tr.setSelection(TextSelection.create(root, from, to)))
}
const run = (state: EditorState, command: Command) => {
  let next = state
  command(state, (tr) => (next = state.apply(tr)))
  next.doc.check()
  return next
}
const block = { latex: 'x^2', display: true, numbered: true }
const inline = { latex: 'x^2', display: false, numbered: true }
const names = (state: EditorState) => state.doc.children.map((node) => node.type.name)

describe('mathError', () => {
  it('accepte les symboles proposés et refuse ce qui sort des mathématiques', () => {
    for (const { latex } of Object.values(PALETTES).flat()) expect(mathError(latex.replace(/#[0?@]/g, 'x'))).toBeNull()
    expect(mathError(String.raw`\text{élan \textbackslash}\left(\begin{cases}a & b\\ c & d\end{cases}\right.`)).toBeNull()
    const refused = String.raw`\input{x} \write18 \begin{verbatim} \end{document} ^^5cinput x$y } { \left( \text{a_b} \text{\begin{cases}} a&b a\\b 50% é \def\a`
    for (const latex of refused.split(' ')) expect([latex, mathError(latex)]).not.toEqual([latex, null])
  })
})

describe('équations', () => {
  it('insère une équation dans la phrase ou sur sa propre ligne', () => {
    const state = run(at(doc(p('ab')), 2), placeEquation(inline, true))
    expect(state.doc.textContent).toBe('ax^2b')
    expect(state.selection.from).toBe(3)
    const other = run(at(doc(p('ab')), 2), placeEquation(block, true))
    expect(names(other)).toEqual(['paragraph', 'equation', 'paragraph'])
    expect(other.selection.$from.index(0)).toBe(2)
  })

  it("n'écrase pas l'équation sélectionnée quand on en insère une autre", () => {
    let state = run(at(doc(p()), 1), placeEquation(block, true))
    state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)))
    expect(names(run(state, placeEquation(block, true)))).toEqual(['equation', 'equation', 'paragraph'])
  })

  it("modifie l'équation sélectionnée et la déplace entre la phrase et sa propre ligne", () => {
    let state = run(at(doc(p()), 1), placeEquation(block, true))
    state = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0)))
    state = run(state, setEquation({ align: 'left' }))
    state = run(state, placeEquation({ latex: 'y', display: true, numbered: false }, false))
    expect(activeEquation(state)?.node.attrs).toMatchObject({ latex: 'y', align: 'left', numbered: false })
    state = run(state, placeEquation(inline, false))
    expect(names(state)).toEqual(['paragraph', 'paragraph'])
    expect(activeEquation(state)?.node.type.name).toBe('inline_equation')
    state = run(state, placeEquation(block, false))
    expect(names(state)).toContain('equation')
  })

  it('numérote par chapitre et passe dans le LaTeX', () => {
    const equation = (numbered: boolean) => schema.node('equation', { latex: 'x', numbered })
    const title = schema.node('heading', { level: 1 }, [schema.text('A '), schema.node('inline_equation', { latex: 'x_1' })])
    const root = doc(equation(true), title, equation(false), equation(true))
    expect([...getNumbers(root, 'equation').values()]).toEqual(['1', '1.1'])
    const { source } = toLatex(root)
    expect(source).toContain('\\chapter[{A \\texorpdfstring{$x_1$}{x\\_1}}]{A $x_1$}')
    expect(source).toContain('\\refstepcounter{equation}(\\theequation)}{x}')
  })

  it('refuse un document dont une équation contient une commande interdite', () => {
    const json = { type: 'equation', attrs: { latex: '\\input{x}', align: 'center', numbered: true } }
    expect(() => schema.nodeFromJSON(json).check()).toThrow()
  })
})
