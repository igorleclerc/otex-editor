import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, TextSelection, type Command, type EditorState, type Transaction } from 'prosemirror-state'
import { insertBlocks } from './commands'
import type { CitedItem } from './references'
import { schema } from './schema'
import { suggestKey, type Source } from './sources'

const { nodes } = schema

const sourcesOf = (doc: Node) => doc.attrs.sources as Source[]

/** La citation sélectionnée. */
export function activeCitation({ selection }: EditorState): { items: CitedItem[]; pos: number } | null {
  if (!(selection instanceof NodeSelection) || selection.node.type !== nodes.citation) return null
  return { items: selection.node.attrs.items, pos: selection.from }
}

export const isBibliographySelected = ({ selection }: EditorState) =>
  selection instanceof NodeSelection && selection.node.type === nodes.bibliography

/** Nombre de citations de chaque source. */
export function countCitations(doc: Node): Map<string, number> {
  const counts = new Map<string, number>()
  doc.descendants((node) => {
    if (node.type !== nodes.citation) return
    for (const { key } of node.attrs.items as CitedItem[]) counts.set(key, (counts.get(key) ?? 0) + 1)
  })
  return counts
}

/** Ajoute la liste des références à la fin du document, si elle n'y est pas. */
function ensureBibliography(tr: Transaction) {
  let found = false
  tr.doc.descendants((node) => {
    found ||= node.type === nodes.bibliography
    return !found
  })
  if (found) return
  const last = tr.doc.lastChild!
  const isEmpty = last.type === nodes.paragraph && !last.childCount && tr.doc.childCount > 1
  tr.insert(tr.doc.content.size - (isEmpty ? last.nodeSize : 0), [
    nodes.heading.create({ level: 1, numbered: false }, schema.text('Bibliographie')),
    nodes.bibliography.create(),
  ])
}

/** Cite une source après la sélection, ou l'ajoute à la citation sélectionnée. */
export function cite(key: string): Command {
  return (state, dispatch) => {
    const { tr } = state
    const current = activeCitation(state)
    const { $to } = state.selection
    const item: CitedItem = { key, page: '' }
    if (current) {
      if (!current.items.some((other) => other.key === key)) setItems(tr, current.pos, [...current.items, item])
    } else if ($to.parent.inlineContent) {
      const needsSpace = /[^\s([«]$/.test($to.nodeBefore?.text ?? '')
      const marks = $to.marks()
      tr.insert($to.pos, [...(needsSpace ? [schema.text(' ', marks)] : []), nodes.citation.create({ items: [item] }, null, marks)])
      tr.setSelection(TextSelection.create(tr.doc, $to.pos + (needsSpace ? 2 : 1)))
    } else {
      const start = insertBlocks(tr, $to, [nodes.paragraph.create(null, nodes.citation.create({ items: [item] }))])
      tr.setSelection(TextSelection.create(tr.doc, start + 2))
    }
    ensureBibliography(tr)
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

function setItems(tr: Transaction, pos: number, items: CitedItem[]) {
  const isSelected = tr.selection instanceof NodeSelection && tr.selection.from === pos
  tr.setNodeAttribute(pos, 'items', items)
  if (isSelected) tr.setSelection(NodeSelection.create(tr.doc, pos))
}

/** Indique les pages d'une source de la citation sélectionnée. */
export function setCitedPage(key: string, page: string): Command {
  return (state, dispatch) => {
    const current = activeCitation(state)
    if (!current) return false
    const { tr } = state
    setItems(tr, current.pos, current.items.map((item) => (item.key === key ? { key, page } : item)))
    dispatch?.(tr)
    return true
  }
}

/** Retire une source de la citation sélectionnée, et la citation si c'était la seule. */
export function removeCited(key: string): Command {
  return (state, dispatch) => {
    const current = activeCitation(state)
    if (!current) return false
    const { tr } = state
    const items = current.items.filter((item) => item.key !== key)
    if (items.length) setItems(tr, current.pos, items)
    else tr.delete(current.pos, current.pos + 1)
    dispatch?.(tr)
    return true
  }
}

/** Applique `change` à toutes les citations ; une citation sans source disparaît. */
function changeCitations(tr: Transaction, change: (items: CitedItem[]) => CitedItem[]) {
  const citations: number[] = []
  tr.doc.descendants((node, pos) => {
    if (node.type === nodes.citation) citations.push(pos)
  })
  // En partant de la fin, une suppression ne décale pas les citations restantes.
  for (const pos of citations.reverse()) {
    const before = tr.doc.nodeAt(pos)!.attrs.items as CitedItem[]
    const items = change(before)
    if (!items.length) tr.delete(pos, pos + 1)
    else if (items.length !== before.length || items.some((item, i) => item !== before[i])) setItems(tr, pos, items)
  }
}

export function setSources(sources: Source[]): Command {
  return (state, dispatch) => {
    dispatch?.(state.tr.setDocAttribute('sources', sources))
    return true
  }
}

export const addSource = (source: Source): Command => (state, dispatch) =>
  setSources([...sourcesOf(state.doc), source])(state, dispatch)

/** Modifie une source. Ses citations la suivent si sa clé change. La clé proposée suit l'auteur et l'année. */
export function changeSource(key: string, change: Partial<Source>): Command {
  return (state, dispatch) => {
    const sources = sourcesOf(state.doc)
    const before = sources.find((source) => source.key === key)
    if (!before) return false
    const others = sources.filter((source) => source !== before)
    const after = { ...before, ...change }
    if (change.key === undefined && key === suggestKey(before, others)) after.key = suggestKey(after, others)
    if (!after.key || others.some((other) => other.key === after.key)) return false

    const tr = state.tr.setDocAttribute(
      'sources',
      sources.map((source) => (source === before ? after : source)),
    )
    if (after.key !== key) {
      changeCitations(tr, (items) => items.map((item) => (item.key === key ? { ...item, key: after.key } : item)))
    }
    dispatch?.(tr)
    return true
  }
}

/** Retire des sources du document, et du texte les citations qui les emploient. */
export function deleteSources(keys: string[]): Command {
  return (state, dispatch) => {
    const tr = state.tr.setDocAttribute(
      'sources',
      sourcesOf(state.doc).filter(({ key }) => !keys.includes(key)),
    )
    changeCitations(tr, (items) => (items.some(({ key }) => keys.includes(key)) ? items.filter(({ key }) => !keys.includes(key)) : items))
    dispatch?.(tr)
    return true
  }
}

/** Double clic sur une citation ou une référence, ou Entrée : `open` montre la source. */
export const citations = (open: (key?: string) => void) =>
  new Plugin({
    props: {
      handleDoubleClickOn: (_view, _pos, node, _nodePos, event, direct) => {
        if (!direct) return false
        if (node.type === nodes.citation) open(node.attrs.items[0].key)
        else if (node.type === nodes.bibliography) {
          open((event.target as HTMLElement).closest<HTMLElement>('.reference')?.dataset.key)
        } else return false
        return true
      },
      handleKeyDown: (view, event) => {
        if (event.key !== 'Enter' || event.ctrlKey || event.metaKey) return false
        const citation = activeCitation(view.state)
        if (!citation && !isBibliographySelected(view.state)) return false
        open(citation?.items[0].key)
        return true
      },
    },
  })
