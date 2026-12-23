import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { revealLatex } from './latex-preview'

export interface Query {
  text: string
  matchCase: boolean
  wholeWord: boolean
}

export interface Match {
  from: number
  to: number
}

/** Les signes que le clavier et la typographie écrivent différemment. */
const VARIANTS = [`'’‘`, `"“”«»`, ' \u00a0\u202f', '-‑']

function toRegExp({ text, matchCase, wholeWord }: Query): RegExp | null {
  if (!text) return null
  const pattern = [...text]
    .map((character) => {
      const variants = VARIANTS.find((signs) => signs.includes(character)) ?? character
      const escaped = [...variants].map((sign) => sign.replace(/[\\^$.*+?()[\]{}|/-]/g, '\\$&'))
      return escaped.length > 1 ? `[${escaped.join('')}]` : escaped[0]
    })
    .join('')
  const word = '[\\p{L}\\p{M}\\p{N}_]'
  return new RegExp(wholeWord ? `(?<!${word})${pattern}(?!${word})` : pattern, matchCase ? 'gu' : 'giu')
}

/** Un signe qu'aucune recherche ne trouve, pour chaque position occupée par autre chose que du texte. */
const OPAQUE = '\ufffc'

export function findMatches(doc: Node, query: Query): Match[] {
  const pattern = toRegExp(query)
  if (!pattern) return []
  const matches: Match[] = []
  doc.descendants((node, pos) => {
    if (!node.inlineContent) return true
    const text = node.children.map((child) => child.text ?? OPAQUE.repeat(child.nodeSize)).join('')
    for (const { index, 0: found } of text.matchAll(pattern)) {
      matches.push({ from: pos + 1 + index, to: pos + 1 + index + found.length })
    }
    // Les notes de bas de page ont leur propre texte.
    return true
  })
  return matches.sort((a, b) => a.from - b.from)
}

interface SearchState {
  query: Query | null
  matches: Match[]
}

export const searchKey = new PluginKey<SearchState>('search')

const NONE: Match[] = []
export const matchesOf = (state: EditorState): Match[] => searchKey.getState(state)?.matches ?? NONE

/** Le résultat sélectionné. */
const isCurrent = ({ selection }: EditorState, { from, to }: Match) => selection.from === from && selection.to === to
export const currentMatch = (state: EditorState): number => matchesOf(state).findIndex((match) => isCurrent(state, match))

/** Le texte sélectionné, s'il tient dans un paragraphe : c'est lui qu'on va chercher. */
export function selectedText({ doc, selection: { $from, $to, from, to } }: EditorState): string {
  return $from.sameParent($to) && $from.parent.isTextblock ? doc.textBetween(from, to) : ''
}

/** Cherche dans le document ; `null` efface les résultats. */
export const setQuery =
  (query: Query | null): Command =>
  (state, dispatch) => {
    dispatch?.(state.tr.setMeta(searchKey, { query }).setMeta('addToHistory', false))
    return true
  }

/** Sélectionne le résultat le plus proche après ou avant `from`, et reprend à l'autre bout du document. */
export function selectMatch(direction: 1 | -1, from?: number): Command {
  return (state, dispatch) => {
    const matches = matchesOf(state)
    if (!matches.length) return false
    const { selection } = state
    // Une sélection qui n'est pas un résultat peut en commencer un.
    const start = from ?? (currentMatch(state) < 0 ? selection.from : selection.to)
    const next =
      direction > 0
        ? (matches.find((match) => match.from >= start) ?? matches[0])
        : (matches.findLast((match) => match.to <= selection.from) ?? matches.at(-1)!)
    dispatch?.(revealLatex(state.tr.setSelection(TextSelection.create(state.doc, next.from, next.to))))
    return true
  }
}

/** Remplace le résultat sélectionné, puis passe au suivant. */
export const replaceMatch =
  (text: string): Command =>
  (state, dispatch, view) => {
    const match = matchesOf(state)[currentMatch(state)]
    if (!match) return selectMatch(1)(state, dispatch)
    dispatch?.(state.tr.insertText(text, match.from, match.to))
    // Le texte écrit peut contenir le texte cherché : la recherche reprend après lui.
    if (view) selectMatch(1, match.from + text.length)(view.state, dispatch)
    return true
  }

export const replaceAll =
  (text: string): Command =>
  (state, dispatch) => {
    const matches = matchesOf(state)
    if (!matches.length) return false
    const { tr } = state
    // De la fin vers le début : les positions qui précèdent ne bougent pas.
    for (const { from, to } of matches.toReversed()) tr.insertText(text, from, to)
    dispatch?.(tr)
    return true
  }

const MAX_HIGHLIGHTS = 1000

export const search = () =>
  new Plugin<SearchState>({
    key: searchKey,
    state: {
      init: () => ({ query: null, matches: NONE }),
      apply: (tr, value) => {
        const asked = tr.getMeta(searchKey) as { query: Query | null } | undefined
        const { query } = asked ?? value
        if (!asked && (!tr.docChanged || !query)) return value
        return { query, matches: query ? findMatches(tr.doc, query) : NONE }
      },
    },
    props: {
      decorations: (state) => {
        const matches = matchesOf(state)
        // Au-delà, surligner chaque résultat ralentirait la frappe sans aider à s'y retrouver.
        const shown = matches.length > MAX_HIGHLIGHTS ? matches.filter((match) => isCurrent(state, match)) : matches
        if (!shown.length) return null
        return DecorationSet.create(
          state.doc,
          shown.map((match) =>
            Decoration.inline(match.from, match.to, { class: isCurrent(state, match) ? 'match current' : 'match' }),
          ),
        )
      },
    },
  })
