import type { Mark, Node } from 'prosemirror-model'
import { Plugin, TextSelection, type Command, type EditorState } from 'prosemirror-state'
import { insertBlocks } from './commands'
import { schema } from './schema'
import { cleanUrl } from './url'

const { nodes, marks } = schema

const linkIn = (node: Node | null | undefined): Mark | undefined => node?.marks.find((mark) => mark.type === marks.link)

interface Link {
  href: string
  from: number
  to: number
}

/** Le lien où se trouve la sélection, en entier. */
export function activeLink({ selection }: EditorState): Link | null {
  const { $from, $to } = selection
  if (!$from.parent.inlineContent || !$from.sameParent($to)) return null
  const mark = linkIn($from.nodeAfter) ?? (selection.empty ? linkIn($from.nodeBefore) : undefined)
  if (!mark) return null
  const { parent } = $from
  // Le lien s'étend sur les textes voisins qui ont la même adresse, quelle que soit leur mise en forme.
  let first = $from.nodeAfter && linkIn($from.nodeAfter) ? $from.index() : $from.index() - 1
  let last = first
  while (first > 0 && mark.isInSet(parent.child(first - 1).marks)) first--
  while (last + 1 < parent.childCount && mark.isInSet(parent.child(last + 1).marks)) last++
  const from = $from.posAtIndex(first)
  const to = $from.posAtIndex(last + 1)
  return $to.pos <= to ? { href: mark.attrs.href, from, to } : null
}

/** Ce que la fenêtre « Lien » propose : le lien actif, ou la sélection. */
export function linkDraft(state: EditorState): { href: string; text: string | null } {
  const link = activeLink(state)
  const { from, to } = link ?? state.selection
  let isPlain = state.doc.resolve(from).sameParent(state.doc.resolve(to))
  state.doc.nodesBetween(from, to, (node) => {
    if (node.isInline && !node.isText) isPlain = false
  })
  // Le texte d'une sélection qui contient autre chose que du texte ne se modifie pas dans un champ.
  return { href: link?.href ?? '', text: isPlain ? state.doc.textBetween(from, to) : null }
}

/** Pose le lien sur la sélection, change le lien actif, ou insère son texte au curseur. */
export function placeLink(href: string, text: string | null): Command {
  return (state, dispatch) => {
    const { from, to } = activeLink(state) ?? state.selection
    const { tr } = state
    const link = marks.link.create({ href })
    const isUnchanged = text === null || (from < to && text === state.doc.textBetween(from, to))
    if (isUnchanged) {
      tr.addMark(from, to, link).setSelection(TextSelection.create(tr.doc, to))
    } else {
      const $from = state.doc.resolve(from)
      const node = schema.text(text, link.addToSet(from < to ? ($from.nodeAfter?.marks ?? []) : $from.marks()))
      if ($from.parent.inlineContent) {
        tr.replaceWith(from, to, node).setSelection(TextSelection.create(tr.doc, from + text.length))
      } else {
        const start = insertBlocks(tr, state.selection.$to, [nodes.paragraph.create(null, node)])
        tr.setSelection(TextSelection.create(tr.doc, start + 1 + text.length))
      }
    }
    // La suite de la phrase ne fait pas partie du lien.
    tr.removeStoredMark(marks.link)
    dispatch?.(tr.scrollIntoView())
    return true
  }
}

/** Retire le lien et garde son texte. */
export const removeLink: Command = (state, dispatch) => {
  const link = activeLink(state)
  if (!link) return false
  dispatch?.(state.tr.removeMark(link.from, link.to, marks.link))
  return true
}

/** Colle une adresse web : elle devient le lien du texte sélectionné, ou s'écrit avec son lien. */
export const pasteUrl =
  (clipboard: string): Command =>
  (state, dispatch) => {
    const text = clipboard.trim()
    const href = /^(https?:\/\/|www\.)\S+$/i.test(text) && cleanUrl(text)
    const { selection } = state
    if (!href || !(selection instanceof TextSelection) || !selection.$from.sameParent(selection.$to)) return false
    return placeLink(href, selection.empty ? text : null)(state, dispatch)
  }

/** Ctrl et clic ouvrent un lien ; une adresse collée en devient un. */
export const links = (open: (href: string) => void) =>
  new Plugin({
    props: {
      handleDOMEvents: {
        // La page ne doit jamais être remplacée par celle du lien.
        click: (_, event) => {
          const link = event.target instanceof Element && event.target.closest('a[href]')
          if (!link) return false
          event.preventDefault()
          if (event.ctrlKey || event.metaKey) open(link.getAttribute('href')!)
          return false
        },
        auxclick: (_, event) => {
          if (event.target instanceof Element && event.target.closest('a[href]')) event.preventDefault()
          return false
        },
      },
      handlePaste: (view, event) =>
        pasteUrl(event.clipboardData?.getData('text/plain') ?? '')(view.state, view.dispatch),
    },
  })
