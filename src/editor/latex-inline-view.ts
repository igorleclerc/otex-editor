import type { Node } from 'prosemirror-model'
import type { EditorView, NodeView } from 'prosemirror-view'

/** Une commande LaTeX dans une phrase. Elle se modifie sur place, comme dans un champ. */
export function latexInlineView(node: Node, view: EditorView, getPos: () => number | undefined): NodeView {
  const dom = document.createElement('span')
  const field = document.createElement('input')
  dom.className = 'latex-inline'
  dom.contentEditable = 'false'
  field.spellcheck = false
  field.setAttribute('aria-label', 'Commande LaTeX')
  dom.append(field)

  const shown = () => (node.attrs.latex as string).trimEnd().replace(/\s+/g, ' ')
  const fit = () => (field.style.width = `${field.value.length + 0.5}ch`)
  const show = () => {
    field.value = shown()
    fit()
  }
  show()

  const commit = () => {
    const pos = getPos()
    if (pos === undefined || field.value === shown()) return
    const { tr } = view.state
    // La fin de la ligne termine un commentaire : sans elle, il avalerait la suite.
    const end = (node.attrs.latex as string).match(/\s*$/)![0]
    view.dispatch(field.value.trim() ? tr.setNodeMarkup(pos, null, { latex: field.value + end }) : tr.delete(pos, pos + 1))
  }
  field.addEventListener('input', fit)
  field.addEventListener('blur', commit)
  field.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') show()
    if (event.key === 'Enter' || event.key === 'Escape') {
      event.preventDefault()
      view.focus()
    }
  })

  return {
    dom,
    update: (next) => {
      if (next.type !== node.type) return false
      node = next
      if (document.activeElement !== field) show()
      return true
    },
    stopEvent: (event) => event.target === field,
    ignoreMutation: () => true,
  }
}
