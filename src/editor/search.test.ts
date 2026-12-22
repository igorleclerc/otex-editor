import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { schema } from './schema'
import { currentMatch, findMatches, matchesOf, replaceAll, replaceMatch, search, selectMatch, setQuery } from './search'

const text = (value: string, bold = false) => schema.text(value, bold ? [schema.marks.strong.create()] : [])
const paragraph = (...content: Parameters<typeof schema.node>[2][]) => schema.node('paragraph', null, content as never)
const query = (value: string, options = {}) => ({ text: value, matchCase: false, wholeWord: false, ...options })

/** Un éditeur sans page affichée. */
function start(...blocks: ReturnType<typeof paragraph>[]) {
  let state = EditorState.create({ doc: schema.node('doc', null, blocks), plugins: [search()] })
  const view = {
    get state() {
      return state
    },
  }
  return {
    view,
    run: (command: Command) => command(state, (tr) => (state = state.apply(tr)), view as never),
    text: () => state.doc.textBetween(0, state.doc.content.size, '|'),
  }
}

describe('recherche', () => {
  const found = (doc: ReturnType<typeof paragraph>, options: ReturnType<typeof query>) =>
    findMatches(schema.node('doc', null, doc), options).map(({ from }) => from)

  it('trouve un texte coupé par sa mise en forme, à la bonne place', () => {
    const note = schema.node('footnote', null, text('chat'))
    expect(found(paragraph(text('Un ch'), text('at', true), note, text(' chat')), query('chat'))).toEqual([4, 9, 15])
  })

  it('suit les options', () => {
    const doc = paragraph(text('Été été étés'))
    expect(found(doc, query('été'))).toEqual([1, 5, 9])
    expect(found(doc, query('été', { matchCase: true }))).toEqual([5, 9])
    expect(found(doc, query('été', { wholeWord: true }))).toEqual([1, 5])
    expect(found(doc, query(''))).toEqual([])
  })

  it('accepte les signes du clavier et ne lit pas de commande', () => {
    expect(found(paragraph(text('l’été : a.b')), query("l'été : a.b"))).toEqual([1])
    expect(found(paragraph(text('axb')), query('a.b'))).toEqual([])
  })

  it('va de résultat en résultat, dans les deux sens, en boucle', () => {
    const { run, view } = start(paragraph(text('a b a b a')))
    run(setQuery(query('a')))
    const ranks = [1, 1, 1, 1, -1, -1].map((direction) => {
      run(selectMatch(direction as 1 | -1))
      return currentMatch(view.state)
    })
    expect(ranks).toEqual([0, 1, 2, 0, 2, 1])
  })

  it('remplace un résultat puis passe au suivant, sans retrouver le texte écrit', () => {
    const { run, view, text: result } = start(paragraph(text('un, un', true)))
    run(setQuery(query('un')))
    run(selectMatch(1))
    run(replaceMatch('un deux'))
    expect(result()).toBe('un deux, un')
    expect(currentMatch(view.state)).toBe(1)
    expect(view.state.doc.firstChild!.firstChild!.marks).toHaveLength(1)
  })

  it('remplace tout en une fois, et sait effacer', () => {
    const { run, view, text: result } = start(paragraph(text('un un')), paragraph(text('un')))
    run(setQuery(query('un')))
    run(replaceAll('des'))
    expect(result()).toBe('des des|des')
    expect(matchesOf(view.state)).toEqual([])
    run(setQuery(query('des')))
    run(replaceAll(''))
    expect(result()).toBe(' |')
  })

  it('commence au curseur', () => {
    const { run, view } = start(paragraph(text('a b a')))
    run((state, dispatch) => (dispatch!(state.tr.setSelection(TextSelection.create(state.doc, 3))), true))
    run(setQuery(query('a')))
    run(selectMatch(1))
    expect(currentMatch(view.state)).toBe(1)
  })
})
