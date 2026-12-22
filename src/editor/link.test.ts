import { EditorState, TextSelection, type Command } from 'prosemirror-state'
import { describe, expect, it } from 'vitest'
import { toLatex } from './latex'
import { activeLink, linkDraft, pasteUrl, placeLink, removeLink } from './link'
import { schema } from './schema'
import { cleanUrl, isSafeUrl } from './url'

const { strong, link } = schema.marks
const URL = 'https://exemple.fr/'

function start(from: number, to = from, linked = false) {
  const marks = linked ? [link.create({ href: URL })] : []
  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, [
      schema.text('Voir '),
      schema.text('le ', marks),
      schema.text('site', [...marks, strong.create()]),
      schema.text(' ici'),
    ]),
  ])
  let state = EditorState.create({ doc, selection: TextSelection.create(doc, from, to) })
  return {
    get state() {
      return state
    },
    run: (command: Command) => command(state, (tr) => (state = state.apply(tr))),
  }
}

describe('adresses', () => {
  it('complète ce que l’auteur tape', () => {
    expect(cleanUrl(' https://exemple.fr/a?b=c ')).toBe('https://exemple.fr/a?b=c')
    expect(cleanUrl('www.exemple.fr')).toBe('https://www.exemple.fr')
    expect(cleanUrl('exemple.fr/page')).toBe('https://exemple.fr/page')
    expect(cleanUrl('nom@exemple.fr')).toBe('mailto:nom@exemple.fr')
  })

  it('refuse le reste', () => {
    for (const url of ['', 'bonjour', '3.14', 'un texte.fr', 'javascript:alert(1)', 'file:///a', 'https://']) {
      expect(cleanUrl(url), url).toBeNull()
    }
    expect(isSafeUrl('data:text/html,a')).toBe(false)
  })
})

describe('liens', () => {
  it('pose un lien sur la sélection sans toucher à son texte', () => {
    const editor = start(6, 13)
    expect(linkDraft(editor.state)).toEqual({ href: '', text: 'le site' })
    editor.run(placeLink(URL, 'le site'))
    expect(editor.state.doc.firstChild!.child(2).marks.map(({ type }) => type.name)).toEqual(['link', 'strong'])
  })

  it('retrouve le lien entier depuis n’importe où dedans, et pas après', () => {
    for (const pos of [6, 8, 9, 13]) expect(activeLink(start(pos, pos, true).state)).toEqual({ href: URL, from: 6, to: 13 })
    expect(activeLink(start(3, 3, true).state)).toBeNull()
    expect(activeLink(start(15, 15, true).state)).toBeNull()
    expect(activeLink(start(10, 16, true).state)).toBeNull()
  })

  it('change le texte, puis retire le lien', () => {
    const editor = start(8, 8, true)
    editor.run(placeLink('https://a.fr/', 'la page'))
    expect(editor.state.doc.textContent).toBe('Voir la page ici')
    expect(activeLink(editor.state)?.href).toBe('https://a.fr/')
    editor.run(removeLink)
    expect(activeLink(editor.state)).toBeNull()
    expect(editor.state.doc.textContent).toBe('Voir la page ici')
  })

  it('fait un lien d’une adresse collée', () => {
    const over = start(6, 13)
    expect(over.run(pasteUrl('https://a.fr/b'))).toBe(true)
    expect(over.state.doc.textContent).toBe('Voir le site ici')
    expect(start(6).run(pasteUrl('un texte'))).toBe(false)
  })

  it('écrit le lien en LaTeX autour de la mise en forme', () => {
    const doc = schema.node('doc', null, [
      schema.node('paragraph', null, [
        schema.text('a', [link.create({ href: 'https://a.fr/b_c?d=%20#e' }), schema.marks.underline.create()]),
      ]),
    ])
    expect(toLatex(doc).source).toContain(
      '\\href{https://a.fr/b\\_c?d=\\%20\\#e}{\\textcolor[HTML]{1A5BBE}{\\uline{a}}}',
    )
  })
})
