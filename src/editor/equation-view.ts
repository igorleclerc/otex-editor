import { t } from '../i18n/index.svelte'
import { mathMarkup } from './math-markup'
import type { Node } from 'prosemirror-model'
import type { NodeView } from 'prosemirror-view'

/** Dessine l'équation avec les polices de LaTeX. Trop large, elle rétrécit pour tenir dans la page, comme dans le PDF. */
export function equationView(node: Node): NodeView {
  const display = !node.isInline
  const dom = document.createElement(display ? 'div' : 'span')
  const formula = document.createElement('span')
  dom.className = display ? 'equation' : 'inline-equation'
  dom.contentEditable = 'false'
  formula.className = 'formula'
  dom.append(formula)

  const fit = () => {
    formula.style.fontSize = ''
    let scale = 1
    // Les largeurs ne suivent pas exactement la taille du texte : un second passage corrige l'écart.
    for (let pass = 0; pass < 2 && dom.scrollWidth > dom.clientWidth; pass++) {
      const number = dom.scrollWidth - formula.offsetWidth
      scale *= (dom.clientWidth - number) / formula.offsetWidth
      formula.style.fontSize = `${scale}em`
    }
  }
  const observer = display ? new ResizeObserver(fit) : null
  observer?.observe(dom)
  observer?.observe(formula)

  const draw = () => {
    formula.innerHTML = mathMarkup(display ? node.attrs.latex : `\\textstyle ${node.attrs.latex}`)
    dom.dataset.align = node.attrs.align ?? ''
    dom.setAttribute('aria-label', t('Équation : {latex}', { latex: node.attrs.latex }))
  }
  draw()

  return {
    dom,
    update: (next) => {
      if (next.type !== node.type) return false
      const changed = next.attrs !== node.attrs
      node = next
      if (changed) draw()
      return true
    },
    ignoreMutation: () => true,
    destroy: () => observer?.disconnect(),
  }
}
