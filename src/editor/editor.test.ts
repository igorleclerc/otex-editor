import { history, undo } from 'prosemirror-history'
import type { Node } from 'prosemirror-model'
import { AllSelection, EditorState, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import {
  clearFormatting,
  activeFont,
  activeList,
  activeStyle,
  appendSection,
  deletePageBreakBefore,
  insertPageBreak,
  setAlign,
  setDocumentAttr,
  setFont,
  setStyle,
  toggleList,
  toggleQuote,
} from './commands'
import { countWords, getOutline } from './outline'
import { schema } from './schema'

const h = (level: number, text: string, numbered = true) => schema.node('heading', { level, numbered }, schema.text(text))
const p = (text: string) => schema.node('paragraph', null, schema.text(text))
const doc = (...content: Node[]) => schema.node('doc', null, content)

/** Place la sélection sur le texte donné. */
function stateAt(root: Node, first: string, last = first) {
  let from = 0
  let to = 0
  root.descendants((node, pos) => {
    if (node.text === first) from = pos
    if (node.text === last) to = pos + node.nodeSize
  })
  return EditorState.create({ doc: root, selection: TextSelection.create(root, from, to), plugins: [history()] })
}

function run(state: EditorState, command: Command) {
  let next = state
  expect(command(state, (tr) => (next = state.apply(tr)))).toBe(true)
  next.doc.check()
  return next
}

describe('plan', () => {
  it('numérote les titres et repart à 1 dans chaque chapitre', () => {
    const outline = getOutline(doc(h(1, 'A'), h(2, 'B'), h(3, 'C'), h(2, 'D'), h(1, 'E'), h(2, 'F')))
    expect(outline.map((item) => item.number)).toEqual(['1', '1.1', '1.1.1', '1.2', '2', '2.1'])
  })

  it('ignore les titres non numérotés dans le compte', () => {
    const outline = getOutline(doc(h(1, 'Résumé', false), h(1, 'A'), h(1, 'B')))
    expect(outline.map((item) => item.number)).toEqual(['', '1', '2'])
  })

  it('compte les mots sans la ponctuation isolée', () => {
    expect(countWords(doc(h(1, 'Titre'), p("Voici l'équation : elle est « simple »."), schema.node('paragraph')))).toBe(6)
  })
})

describe('styles', () => {
  it('transforme un élément de liste en titre', () => {
    const list = run(stateAt(doc(p('un')), 'un'), toggleList('bullet_list'))
    expect(activeList(list)).toBe('bullet_list')
    const heading = run(list, setStyle('heading2'))
    expect(heading.doc.eq(doc(h(2, 'un')))).toBe(true)
  })

  it('met plusieurs blocs en citation puis les en sort', () => {
    const before = doc(p('un'), p('deux'))
    const quoted = run(stateAt(before, 'un', 'deux'), toggleQuote)
    expect(activeStyle(quoted)).toBe('quote')
    expect(quoted.doc.childCount).toBe(1)
    expect(run(quoted, toggleQuote).doc.eq(before)).toBe(true)
  })

  it('met en citation une sélection qui mélange titre et texte', () => {
    for (const root of [doc(p('un'), h(1, 'deux')), doc(h(1, 'un'), p('deux'))]) {
      expect(run(stateAt(root, 'un', 'deux'), setStyle('quote')).doc.childCount).toBe(1)
    }
  })

  it('applique un titre à une sélection qui mélange les styles', () => {
    const state = run(stateAt(doc(h(1, 'un'), p('deux')), 'un', 'deux'), setStyle('heading1'))
    expect(state.doc.eq(doc(h(1, 'un'), h(1, 'deux')))).toBe(true)
  })

  it("s'annule en une seule fois", () => {
    const before = doc(schema.node('blockquote', null, p('un')))
    const heading = run(stateAt(before, 'un'), setStyle('heading1'))
    expect(run(heading, undo).doc.eq(before)).toBe(true)
  })
})

describe('listes et paragraphes', () => {
  const li = (...content: Node[]) => schema.node('list_item', null, content)
  const ul = (...items: Node[]) => schema.node('bullet_list', null, items)

  it('sort un élément du milieu ou un élément qui a une sous-liste', () => {
    const middle = run(stateAt(doc(ul(li(p('a')), li(p('b')), li(p('c')))), 'b'), setStyle('heading1'))
    expect(middle.doc.eq(doc(ul(li(p('a'))), h(1, 'b'), ul(li(p('c')))))).toBe(true)
    const parent = run(stateAt(doc(ul(li(p('a'), ul(li(p('b')))))), 'a'), setStyle('heading1'))
    expect(parent.doc.eq(doc(h(1, 'a'), ul(li(p('b')))))).toBe(true)
    const nested = run(stateAt(doc(ul(li(p('a'), ul(li(p('b')))))), 'b'), setStyle('heading1'))
    expect(nested.doc.eq(doc(ul(li(p('a'))), h(1, 'b')))).toBe(true)
  })

  it('met tout le document en liste, puis en style Normal', () => {
    const root = doc(h(1, 'a'), schema.node('blockquote', null, p('b')), ul(li(p('c'))))
    const all = EditorState.create({ doc: root, selection: new AllSelection(root) })
    const list = run(all, toggleList('ordered_list'))
    expect(list.doc.childCount).toBe(1)
    expect(list.doc.firstChild!.childCount).toBe(3)
    expect(run(all, setStyle('normal')).doc.eq(doc(p('a'), p('b'), ul(li(p('c')))))).toBe(true)
  })

  it('garde alignement et numérotation quand le style ne change pas ces réglages', () => {
    const centered = run(stateAt(doc(p('a')), 'a'), setAlign('center'))
    expect(run(centered, setStyle('quote')).doc.firstChild!.firstChild!.attrs.align).toBe('center')
    const heading = run(stateAt(doc(h(1, 'a', false)), 'a'), setStyle('heading2'))
    expect(heading.doc.eq(doc(h(2, 'a', false)))).toBe(true)
  })

  it('passe de puces à numéros, puis retire la liste', () => {
    const bullets = run(stateAt(doc(p('un')), 'un'), toggleList('bullet_list'))
    const numbers = run(bullets, toggleList('ordered_list'))
    expect(activeList(numbers)).toBe('ordered_list')
    expect(run(numbers, toggleList('ordered_list')).doc.eq(doc(p('un')))).toBe(true)
  })

  it("n'aligne que les paragraphes", () => {
    expect(run(stateAt(doc(p('un')), 'un'), setAlign('center')).doc.firstChild!.attrs.align).toBe('center')
    expect(setAlign('center')(stateAt(doc(h(1, 'un')), 'un'))).toBe(false)
  })

  it('ajoute une section à la fin', () => {
    const state = run(stateAt(doc(p('un')), 'un'), appendSection)
    expect(state.doc.lastChild!.type.name).toBe('heading')
    expect(state.selection.$from.parent).toBe(state.doc.lastChild)
  })
})

describe('sauts de page et polices', () => {
  const pageBreak = schema.node('page_break')
  const cursor = (root: Node, pos: number) =>
    EditorState.create({ doc: root, selection: TextSelection.create(root, pos), plugins: [history()] })

  it('coupe un paragraphe, puis retour arrière retire le saut', () => {
    const split = run(cursor(doc(p('abcd')), 3), insertPageBreak)
    expect(split.doc.eq(doc(p('ab'), pageBreak, p('cd')))).toBe(true)
    expect(split.selection.$from.parent.textContent).toBe('cd')
    expect(run(split, deletePageBreakBefore).doc.eq(doc(p('ab'), p('cd')))).toBe(true)
  })

  it('crée un paragraphe après un saut en fin de document', () => {
    const state = run(cursor(doc(p('ab')), 3), insertPageBreak)
    expect(state.doc.eq(doc(p('ab'), pageBreak, schema.node('paragraph')))).toBe(true)
  })

  it('ne coupe pas une citation', () => {
    const quote = schema.node('blockquote', null, p('ab'))
    expect(run(cursor(doc(quote, p('c')), 3), insertPageBreak).doc.eq(doc(quote, pageBreak, p('c')))).toBe(true)
  })

  it('change la police de la sélection et revient à celle du document', () => {
    const times = run(stateAt(doc(p('un')), 'un'), setFont('tex-gyre-termes'))
    expect(activeFont(times)).toBe('tex-gyre-termes')
    expect(run(times, setFont('latin-modern-roman')).doc.eq(doc(p('un')))).toBe(true)
  })

  it('efface la mise en forme sans retirer les liens', () => {
    const { link, strong, font_size } = schema.marks
    const text = schema.text('un', [strong.create(), font_size.create({ size: 20 }), link.create({ href: 'https://a.fr' })])
    const state = run(stateAt(doc(schema.node('paragraph', null, text)), 'un'), clearFormatting)
    expect(state.doc.firstChild!.firstChild!.marks.map((mark) => mark.type)).toEqual([link])
  })

  it('change la police du document, et cela s\'annule', () => {
    const state = run(stateAt(doc(p('un')), 'un'), setDocumentAttr('font', 'tex-gyre-heros'))
    expect(activeFont(state)).toBe('tex-gyre-heros')
    expect(activeFont(run(state, undo))).toBe('latin-modern-roman')
  })
})
