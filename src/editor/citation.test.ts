import type { Node } from 'prosemirror-model'
import { EditorState, NodeSelection, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { addSource, changeSource, cite, countCitations, deleteSources, removeCited, setCitedPage } from './citation'
import { parseDocument, serializeDocument } from './file'
import { toLatex } from './latex'
import { citationId, type CitedItem } from './references'
import { schema } from './schema'
import { matches, mergeSources, readDate, suggestKey, type Source } from './sources'

const lamport: Source = { key: 'lamport1994', type: 'book', author: 'Lamport, Leslie', title: 'LaTeX', date: '1994' }
const hugo: Source = { key: 'hugo', type: 'book', author: 'Hugo, Victor' }

const p = (text: string) => schema.node('paragraph', null, text ? schema.text(text) : [])
const start = (...content: Node[]) => {
  const doc = schema.node('doc', { sources: [lamport, hugo] }, content)
  return EditorState.create({ doc, selection: TextSelection.atEnd(doc) })
}
const run = (state: EditorState, ...commands: Command[]) =>
  commands.reduce((current, command) => {
    let next = current
    command(current, (tr) => (next = current.apply(tr)))
    next.doc.check()
    return next
  }, state)

const citationsOf = ({ doc }: EditorState) => {
  const found: { pos: number; items: CitedItem[] }[] = []
  doc.descendants((node, pos) => {
    if (node.type.name === 'citation') found.push({ pos, items: node.attrs.items })
  })
  return found
}
const select = (state: EditorState, index = 0) =>
  state.apply(state.tr.setSelection(NodeSelection.create(state.doc, citationsOf(state)[index].pos)))
const blocks = ({ doc }: EditorState) => doc.children.map((node) => node.type.name)

describe('citer', () => {
  it('sépare la citation du mot et ajoute la liste des références une seule fois', () => {
    const state = run(start(p('Selon')), cite('hugo'), cite('lamport1994'))
    expect(state.doc.firstChild!.textContent).toBe('Selon ')
    expect(citationsOf(state).map(({ items }) => items[0].key)).toEqual(['hugo', 'lamport1994'])
    expect(blocks(state)).toEqual(['paragraph', 'heading', 'bibliography'])
  })

  it('place la liste avant le paragraphe vide de la fin', () => {
    const state = start(p('a'), p(''))
    const cited = run(state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2))), cite('hugo'))
    expect(blocks(cited)).toEqual(['paragraph', 'heading', 'bibliography', 'paragraph'])
  })

  it('complète la citation sélectionnée, puis en retire les sources', () => {
    const state = run(select(run(start(p('a')), cite('hugo'))), cite('lamport1994'), cite('hugo'), setCitedPage('hugo', '12'))
    expect(citationsOf(state)[0].items).toEqual([{ key: 'hugo', page: '12' }, { key: 'lamport1994', page: '' }])
    expect(citationsOf(run(state, removeCited('hugo'), removeCited('lamport1994')))).toEqual([])
  })

  it("n'efface pas une image sélectionnée", () => {
    const state = start(schema.node('page_break'), p(''))
    const cited = run(state.apply(state.tr.setSelection(NodeSelection.create(state.doc, 0))), cite('hugo'))
    expect(blocks(cited).slice(0, 2)).toEqual(['page_break', 'paragraph'])
  })
})

describe('sources', () => {
  it("garde les citations d'une source dont la clé change", () => {
    const state = run(start(p('a')), cite('lamport1994'), changeSource('lamport1994', { date: '1986' }))
    expect(state.doc.attrs.sources[0].key).toBe('lamport1986')
    expect(countCitations(state.doc)).toEqual(new Map([['lamport1986', 1]]))
  })

  it('refuse une clé vide ou déjà prise, et ne touche pas à une clé choisie', () => {
    const state = start(p('a'))
    expect(changeSource('hugo', { key: '' })(state)).toBe(false)
    expect(changeSource('hugo', { key: 'lamport1994' })(state)).toBe(false)
    const renamed = run(state, changeSource('hugo', { key: 'miserables' }), changeSource('miserables', { date: '1862' }))
    expect(renamed.doc.attrs.sources[1].key).toBe('miserables')
  })

  it('retire du texte les citations des sources supprimées', () => {
    const state = run(select(run(start(p('a')), cite('hugo'))), cite('lamport1994'))
    const more = run(state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2))), cite('hugo'))
    const left = run(more, deleteSources(['hugo']))
    expect(citationsOf(left).map(({ items }) => items.map(({ key }) => key))).toEqual([['lamport1994']])
  })

  it('propose des clés différentes', () => {
    expect(suggestKey({ key: '', type: 'book', author: 'Müller Éloi, A.', date: '2020-05' }, [])).toBe('mullereloi2020')
    expect(suggestKey({ ...lamport, key: '' }, [lamport])).toBe('lamport1994-2')
    expect(suggestKey({ key: '', type: 'book' }, [])).toBe('source')
  })

  it('lit les dates écrites à la française', () => {
    const dates = ['1994', ' 12/5/2024 ', '05/2024', '2024-05-12', '31/02/2024', 'mai 2024', '20']
    expect(dates.map(readDate)).toEqual(['1994', '2024-05-12', '2024-05', '2024-05-12', null, null, null])
  })

  it('cherche sans tenir compte des accents', () => {
    expect(matches({ key: 'a', type: 'book', title: 'Écrire une thèse' }, 'these ecrire')).toBe(true)
    expect(matches(hugo, 'zola')).toBe(false)
  })

  it("n'importe pas deux fois la même source", () => {
    const again: Source = { ...lamport, key: 'autre', title: 'latex.', publisher: 'X' }
    const other: Source = { key: 'hugo', type: 'book', title: 'Les Misérables' }
    const merged = mergeSources([lamport, hugo], [again, other, { ...other, key: 'encore' }])
    expect(merged.map(({ key }) => key)).toEqual(['lamport1994', 'hugo', 'hugo-2'])
    expect(merged[0]).toBe(lamport)
  })

  it('les enregistre dans le fichier et refuse deux clés identiques', () => {
    const { doc } = run(start(p('a')), cite('hugo'))
    expect(parseDocument(serializeDocument(doc)).eq(doc)).toBe(true)
    expect(() => run(start(p('a')), addSource(hugo))).toThrow('Source incorrecte')
  })
})

it('écrit les citations et la liste des références en LaTeX', () => {
  const { doc } = run(start(p('Selon')), cite('hugo'))
  const { source } = toLatex(doc, {
    citations: new Map([[citationId([{ key: 'hugo', page: '' }]), [{ text: '(Hugo & Cie)' }]]]),
    hanging: true,
    list: [{ key: 'hugo', label: [], text: [{ text: 'Titre_', italic: true }, { text: 'https://a.fr/b_%20c', url: 'https://a.fr/b_%20c' }] }],
  })
  expect(source).toContain('{}Selon (Hugo \\& Cie)\\par')
  expect(source).toContain('\\textit{Titre\\_}\\href{https://a.fr/b\\_\\%20c}{https://\\allowbreak{}a.\\allowbreak{}fr/\\allowbreak{}b\\_\\allowbreak{}\\%20c}')
  expect(toLatex(doc).source).toContain('(source absente)')
})
