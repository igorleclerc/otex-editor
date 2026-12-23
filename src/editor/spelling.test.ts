import { EditorState, TextSelection, type Transaction } from 'prosemirror-state'
import type { DecorationSet, EditorView } from 'prosemirror-view'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import type { Language } from '../i18n/translate'
import { schema } from './schema'
import { mistakeAt, spelling, wordsOf } from './spelling'

const { nodes, marks } = schema
const paragraph = (...content: (string | ReturnType<typeof schema.text>)[]) =>
  nodes.paragraph.create(null, content.map((part) => (typeof part === 'string' ? schema.text(part) : part)))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

test('garde les mots et laisse les adresses, les nombres, les sigles et le LaTeX', () => {
  const text = "L’élève parle d'API, voir https://exemple.fr/pagee ou igor@exemple.fr, note.tex, 3e et peut-être. A"
  expect(wordsOf(paragraph(text)).map((word) => word.text)).toEqual(['L’élève', 'parle', "d'API", 'voir', 'ou', 'et', 'peut-être'])
  expect(wordsOf(nodes.latex_block.create(null, schema.text('\\begin{tabular} mott')))).toEqual([])
  // Un mot dont une lettre est en gras reste un seul mot.
  expect(wordsOf(paragraph('un m', schema.text('o', [marks.strong.create()]), 't'))).toEqual([
    { text: 'un', from: 0 },
    { text: 'mot', from: 3 },
  ])
})

function mount(text: string, wrong: Record<Language, string[]>, language: Language = 'fr') {
  const check = vi.fn(async (words: string[], language: Language) => words.filter((word) => wrong[language].includes(word)))
  const plugin = spelling({ language: () => language, check })
  // Les essais n'ont pas de page : seul le strict nécessaire de la vue est imité.
  const view = {
    composing: false,
    state: EditorState.create({ doc: nodes.doc.create(null, paragraph(text)), plugins: [plugin] }),
    dispatch(tr: Transaction) {
      const previous = view.state
      view.state = previous.apply(tr)
      checker.update!(view as unknown as EditorView, previous)
    },
  }
  const checker = plugin.spec.view!(view as unknown as EditorView)
  const underlined = () => {
    const shown = plugin.props.decorations!.call(plugin, view.state) as DecorationSet
    return shown.find().map(({ from, to }) => view.state.doc.textBetween(from, to))
  }
  return { view, check, underlined }
}

test('souligne les mots mal écrits, sauf celui qu’on est en train d’écrire', async () => {
  const { view, check, underlined } = mount('Un mott juste', { fr: ['mott', 'fautt'], en: [] })
  await vi.runAllTimersAsync()
  expect(underlined()).toEqual(['mott'])
  expect(mistakeAt(view.state, 6)).toEqual({ from: 4, to: 8, text: 'mott', language: 'fr' })

  view.dispatch(view.state.tr.setSelection(TextSelection.atEnd(view.state.doc)))
  view.dispatch(view.state.tr.insertText(' fautt'))
  await vi.runAllTimersAsync()
  expect(underlined()).toEqual(['mott'])
  // Seul le nouveau mot est demandé.
  expect(check).toHaveBeenLastCalledWith(['fautt'], 'fr')
  view.dispatch(view.state.tr.insertText(' '))
  expect(underlined()).toEqual(['mott', 'fautt'])
})

test('corrige en français un texte français qui ne le dit pas', async () => {
  const { view, underlined } = mount('Un mott écrit en français ici', { en: ['Un', 'mott', 'écrit', 'français', 'ici'], fr: ['mott'] }, 'en')
  await vi.runAllTimersAsync()
  expect(underlined()).toEqual(['mott'])
  expect(mistakeAt(view.state, 6)?.language).toBe('fr')
})

test('ne souligne rien dans un document écrit dans une autre langue', async () => {
  const words = Array.from({ length: 50 }, (_, i) => `mot${String.fromCharCode(97 + (i % 26), 97 + Math.floor(i / 26))}`)
  const { underlined } = mount(words.join(' '), { fr: words.slice(0, 30), en: words })
  await vi.runAllTimersAsync()
  expect(underlined()).toEqual([])
})
