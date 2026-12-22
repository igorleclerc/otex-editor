import { Fragment, Slice, type Node } from 'prosemirror-model'
import { NodeSelection, Plugin, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import type { EditorView, NodeView } from 'prosemirror-view'
import { schema } from './schema'

const { nodes } = schema

/** La note dont on écrit le texte, ou celle dont l'appel est sélectionné. */
export function activeFootnote({ selection }: EditorState): { node: Node; pos: number } | null {
  if (selection instanceof NodeSelection) {
    return selection.node.type === nodes.footnote ? { node: selection.node, pos: selection.from } : null
  }
  const { $from } = selection
  return $from.parent.type === nodes.footnote ? { node: $from.parent, pos: $from.before() } : null
}

/** Ajoute un appel de note après la sélection et place le curseur dans la note. */
export const insertFootnote: Command = (state, dispatch) => {
  const { $to } = state.selection
  if (!$to.parent.inlineContent || !$to.parent.canReplaceWith($to.index(), $to.index(), nodes.footnote)) return false
  const tr = state.tr.insert($to.pos, nodes.footnote.create())
  dispatch?.(tr.setSelection(TextSelection.create(tr.doc, $to.pos + 1)).scrollIntoView())
  return true
}

/** Revient dans le texte, juste après l'appel de la note. */
export const leaveFootnote: Command = (state, dispatch) => {
  const note = activeFootnote(state)
  if (!note) return false
  dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, note.pos + note.node.nodeSize)).scrollIntoView())
  return true
}

export const deleteFootnote: Command = (state, dispatch) => {
  const note = activeFootnote(state)
  if (!note) return false
  dispatch?.(state.tr.delete(note.pos, note.pos + note.node.nodeSize).scrollIntoView())
  return true
}

/** Va dans la note qui suit le curseur ; après la dernière, reprend à la première. */
export const nextFootnote: Command = (state, dispatch) => {
  const notes: number[] = []
  state.doc.descendants((node, pos) => {
    if (node.type === nodes.footnote) notes.push(pos)
  })
  if (!notes.length) return false
  const next = notes.find((pos) => pos >= state.selection.to) ?? notes[0]
  dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, next + 1)).scrollIntoView())
  return true
}

/**
 * Retour arrière au début d'une note la retire si elle est vide. Juste après un appel de note,
 * il le sélectionne : un second appui le supprime, avec le texte de la note.
 */
export const backspaceFootnote: Command = (state, dispatch) => {
  const { $from, empty } = state.selection
  if (!empty) return false
  if ($from.parent.type === nodes.footnote) {
    if ($from.parentOffset > 0) return false
    return $from.parent.childCount ? true : deleteFootnote(state, dispatch)
  }
  const before = $from.nodeBefore
  if (before?.type !== nodes.footnote) return false
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, $from.pos - before.nodeSize)))
  return true
}

/** Suppr à la fin d'une note ne touche pas au texte qui suit son appel ; juste avant l'appel, il le sélectionne. */
export const deleteBeforeFootnote: Command = (state, dispatch) => {
  const { $from, empty } = state.selection
  if (!empty) return false
  if ($from.parent.type === nodes.footnote) return $from.parentOffset === $from.parent.content.size
  if ($from.nodeAfter?.type !== nodes.footnote) return false
  dispatch?.(state.tr.setSelection(NodeSelection.create(state.doc, $from.pos)))
  return true
}

/** Les flèches passent d'un côté à l'autre d'un appel, sans descendre dans la note ni en sortir par erreur. */
export function skipFootnote(direction: 1 | -1): Command {
  return (state, dispatch) => {
    const { $head, empty } = state.selection
    if (!empty || state.selection instanceof NodeSelection) return false
    if ($head.parent.type === nodes.footnote) {
      return $head.parentOffset === (direction > 0 ? $head.parent.content.size : 0)
    }
    const beside = direction > 0 ? $head.nodeAfter : $head.nodeBefore
    if (beside?.type !== nodes.footnote) return false
    dispatch?.(state.tr.setSelection(TextSelection.create(state.doc, $head.pos + direction * beside.nodeSize)).scrollIntoView())
    return true
  }
}

/** Une note tient en un paragraphe : ce qu'on y colle perd ses blocs et garde sa mise en forme. */
function flatten(slice: Slice): Slice {
  const content: Node[] = []
  const add = (parent: Fragment) => {
    let isInline = false
    parent.forEach((node) => {
      if (node.type === nodes.footnote) return
      if (node.isInline) {
        if (!isInline && content.length) content.push(schema.text(' '))
        isInline = true
        content.push(node)
      } else add(node.content)
    })
  }
  add(slice.content)
  return new Slice(Fragment.from(content), 0, 0)
}

/** L'appel de note dans la phrase, et la note que la pagination place en bas de la feuille. */
function footnoteView(node: Node): NodeView {
  const dom = document.createElement('span')
  const mark = document.createElement('span')
  const body = document.createElement('span')
  dom.className = 'footnote'
  mark.className = 'footnote-mark'
  mark.contentEditable = 'false'
  body.className = 'footnote-body'
  dom.append(mark, body)
  const draw = () => body.classList.toggle('empty', !node.childCount)
  draw()
  return {
    dom,
    contentDOM: body,
    update: (next) => {
      if (next.type !== node.type) return false
      node = next
      draw()
      return true
    },
    // La pagination déplace la note sans changer le document.
    ignoreMutation: (mutation) => mutation.type === 'attributes' || (mutation.type !== 'selection' && !body.contains(mutation.target)),
  }
}

function caretAt({ left, top }: { left: number; top: number }): [globalThis.Node, number] | null {
  if (document.caretPositionFromPoint) {
    const caret = document.caretPositionFromPoint(left, top)
    return caret && [caret.offsetNode, caret.offset]
  }
  const range = document.caretRangeFromPoint(left, top)
  return range && [range.startContainer, range.startOffset]
}

/**
 * ProseMirror cherche la position d'un clic dans le cadre du paragraphe, dont les notes sortent :
 * il placerait le curseur dans la phrase. Dans une note, on la lit directement.
 */
export function findClicksInNotes(view: EditorView) {
  const posAtCoords = view.posAtCoords.bind(view)
  view.posAtCoords = (coords) => {
    const body = document.elementFromPoint(coords.left, coords.top)?.closest('.footnote-body')
    const caret = body && view.dom.contains(body) && caretAt(coords)
    if (!caret || !body.contains(caret[0])) return posAtCoords(coords)
    const pos = view.posAtDOM(...caret)
    const $pos = view.state.doc.resolve(pos)
    return $pos.parent.type === nodes.footnote ? { pos, inside: $pos.before(), affinity: 0 } : posAtCoords(coords)
  }
}

/** Touche Fin. Le navigateur s'arrêterait avant un appel de note placé en bout de ligne : on le passe. */
function moveToLineEnd(view: EditorView, extend: boolean): boolean {
  const { selection, doc } = view.state
  const line = document.getSelection()
  if (!line?.focusNode || !(selection instanceof TextSelection)) return false
  if (!selection.$head.parent.children.some((node) => node.type === nodes.footnote)) return false
  line.modify(extend ? 'extend' : 'move', 'forward', 'lineboundary')
  let $head = doc.resolve(view.posAtDOM(line.focusNode, line.focusOffset))
  while ($head.nodeAfter?.type === nodes.footnote) $head = doc.resolve($head.pos + $head.nodeAfter.nodeSize)
  if (!$head.parent.inlineContent) return false
  const anchor = extend ? selection.anchor : $head.pos
  view.dispatch(view.state.tr.setSelection(TextSelection.create(doc, anchor, $head.pos)).scrollIntoView())
  return true
}

export const footnotes = () =>
  new Plugin({
    props: {
      nodeViews: { footnote: footnoteView },
      handleDOMEvents: {
        mousedown: (view, event) => {
          const mark = event.target instanceof Element && event.target.closest('.footnote-mark')
          if (!mark || event.button !== 0) return false
          event.preventDefault()
          const $pos = view.state.doc.resolve(view.posAtDOM(mark.nextElementSibling!, 0))
          view.dispatch(view.state.tr.setSelection(TextSelection.create(view.state.doc, $pos.end())).scrollIntoView())
          view.focus()
          return true
        },
      },
      handleKeyDown: (view, event) =>
        event.key === 'End' && !event.ctrlKey && !event.metaKey && !event.altKey && moveToLineEnd(view, event.shiftKey),
      handlePaste: (view, _event, slice) => {
        const { $from, $to } = view.state.selection
        if ($from.parent.type !== nodes.footnote || !$from.sameParent($to)) return false
        view.dispatch(view.state.tr.replaceSelection(flatten(slice)).scrollIntoView())
        return true
      },
    },
  })
