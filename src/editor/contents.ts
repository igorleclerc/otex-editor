import type { Node } from 'prosemirror-model'
import { NodeSelection, Plugin, type Command, type EditorState } from 'prosemirror-state'
import { translate } from '../i18n/translate'
import { listEntries, type ListKind } from './outline'
import { schema } from './schema'

const { nodes } = schema

const TITLES: Record<ListKind, string> = {
  headings: 'Table des matières',
  figures: 'Table des figures',
  tables: 'Liste des tableaux',
}

/** La table des matières ou la liste sélectionnée. */
export function activeContents({ selection }: EditorState): { kind: ListKind; depth: number } | null {
  if (!(selection instanceof NodeSelection) || selection.node.type !== nodes.contents) return null
  const { kind, depth } = selection.node.attrs
  return { kind, depth }
}

function findContents(doc: Node, matches: (node: Node) => boolean): number | null {
  let found: number | null = null
  doc.forEach((node, pos) => {
    if (node.type === nodes.contents && matches(node)) found = pos
  })
  return found
}

/**
 * Insère la table des matières ou une liste, avec son titre. Elle va dans le paragraphe vide où est le curseur,
 * ou sinon au début du document. Si elle existe déjà, elle est seulement sélectionnée.
 */
export function insertContents(kind: ListKind): Command {
  return (state, dispatch) => {
    const { doc, tr, selection } = state
    const { $from } = selection
    const isEmptyLine = $from.depth === 1 && $from.parent.type === nodes.paragraph && !$from.parent.childCount && doc.childCount > 1
    let pos = isEmptyLine ? null : findContents(doc, (node) => node.attrs.kind === kind)
    if (pos === null) {
      const blocks = [
        nodes.heading.create({ level: 1, numbered: false }, schema.text(translate(TITLES[kind], doc.attrs.language))),
        nodes.contents.create({ kind }),
      ]
      const last = findContents(doc, () => true)
      let start = last === null ? 0 : last + 1
      if (isEmptyLine) {
        start = $from.before()
        tr.delete(start, $from.after())
      } else if (last === null && doc.firstChild!.type !== nodes.page_break) {
        // Le texte commence sur une nouvelle page.
        blocks.push(nodes.page_break.create())
      }
      tr.insert(start, blocks)
      pos = start + blocks[0].nodeSize
      if (!tr.doc.nodeAt(pos + 1)) tr.insert(pos + 1, nodes.paragraph.create())
    }
    dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, pos)).scrollIntoView())
    return true
  }
}

/** Choisit jusqu'à quel niveau de titre va la table des matières sélectionnée. */
export function setContentsDepth(depth: number): Command {
  return (state, dispatch) => {
    if (!activeContents(state)) return false
    const { from } = state.selection
    const tr = state.tr.setNodeAttribute(from, 'depth', depth)
    dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, from)))
    return true
  }
}

/** Double clic sur une ligne : `goTo` montre le titre, la figure ou le tableau. */
export const contentsLinks = (goTo: (pos: number) => void) =>
  new Plugin({
    props: {
      handleDoubleClickOn: (view, _pos, node, nodePos, event, direct) => {
        if (!direct || node.type !== nodes.contents) return false
        const entry = (event.target as HTMLElement).closest('.contents-entry')
        const rows = [...(view.nodeDOM(nodePos) as HTMLElement).querySelectorAll('.contents-entry')]
        const target = entry && listEntries(view.state.doc, node.attrs.kind, node.attrs.depth)[rows.indexOf(entry)]
        if (target) goTo(target.pos)
        return true
      },
    },
  })
