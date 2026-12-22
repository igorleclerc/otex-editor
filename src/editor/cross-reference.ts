import { NodeSelection, Plugin, type Command, type EditorState } from 'prosemirror-state'
import { insertInline } from './commands'
import { schema } from './schema'
import { listTargets, targetsById, type CrossReferenceForm } from './targets'

const { nodes } = schema

/** Le renvoi sélectionné. */
export function activeCrossReference({ selection }: EditorState): { target: string; form: CrossReferenceForm } | null {
  if (!(selection instanceof NodeSelection) || selection.node.type !== nodes.cross_reference) return null
  const { target, form } = selection.node.attrs
  return { target, form }
}

const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(10)), (byte) => (byte % 36).toString(36)).join('')

/** Insère après la sélection un renvoi vers l'élément placé à `targetPos`, ou y fait mener le renvoi sélectionné. */
export function placeCrossReference(targetPos: number, form: CrossReferenceForm): Command {
  return (state, dispatch) => {
    const { tr, selection } = state
    const id = state.doc.nodeAt(targetPos)!.attrs.id ?? newId()
    tr.setNodeAttribute(targetPos, 'id', id)
    if (activeCrossReference(state)) {
      tr.setNodeMarkup(selection.from, null, { target: id, form })
      tr.setSelection(NodeSelection.create(tr.doc, selection.from))
    } else insertInline(tr, selection.to, nodes.cross_reference.create({ target: id, form }))
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

export function setCrossReferenceForm(form: CrossReferenceForm): Command {
  return (state, dispatch) => {
    if (!activeCrossReference(state)) return false
    const { from } = state.selection
    const tr = state.tr.setNodeAttribute(from, 'form', form)
    dispatch?.(tr.setSelection(NodeSelection.create(tr.doc, from)))
    return true
  }
}

/** Une copie ou un titre coupé en deux ne garde pas le nom de l'original : les renvois mènent toujours à celui-ci. */
const uniqueIds = new Plugin({
  appendTransaction: (transactions, { doc: before }, { doc, tr }) => {
    if (!transactions.some((change) => change.docChanged)) return null
    const places = new Map<string, number[]>()
    for (const { id, pos } of listTargets(doc)) if (id) places.set(id, [...(places.get(id) ?? []), pos])
    const doubles = [...places].filter(([, positions]) => positions.length > 1)
    if (!doubles.length) return null
    const originals = targetsById(before)
    for (const [id, positions] of doubles) {
      const old = originals.get(id)?.pos
      const moved = old === undefined ? -1 : transactions.reduce((pos, { mapping }) => mapping.map(pos), old)
      const kept = positions.includes(moved) ? moved : positions[0]
      for (const pos of positions) if (pos !== kept) tr.setNodeAttribute(pos, 'id', null)
    }
    return tr
  },
})

interface Handlers {
  goTo: (pos: number) => void
  /** L'utilisateur veut changer la cible du renvoi sélectionné. */
  edit: () => void
}

/** Double clic sur un renvoi : va à sa cible. Entrée : change sa cible. */
export const crossReferences = ({ goTo, edit }: Handlers) => [
  uniqueIds,
  new Plugin({
    props: {
      handleDoubleClickOn: (view, _pos, node, _nodePos, _event, direct) => {
        if (!direct || node.type !== nodes.cross_reference) return false
        const target = targetsById(view.state.doc).get(node.attrs.target)
        if (target) goTo(target.pos)
        return true
      },
      handleKeyDown: (view, event) => {
        if (event.key !== 'Enter' || event.ctrlKey || event.metaKey || !activeCrossReference(view.state)) return false
        edit()
        return true
      },
    },
  }),
]
