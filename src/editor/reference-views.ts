import type { Node } from 'prosemirror-model'
import type { Decoration, NodeView, NodeViewConstructor } from 'prosemirror-view'
import { createSpacer } from './pagination'
import { MISSING, URL_BREAKS, type References, type ReferenceSpec, type Span } from './references'

export function spanElements(spans: Span[]): HTMLElement[] {
  return spans.map(({ text, bold, italic, small_caps, superscript, url }) => {
    const element = document.createElement(superscript ? 'sup' : 'span')
    if (bold) element.style.fontWeight = 'bold'
    if (italic) element.style.fontStyle = 'italic'
    if (small_caps) element.style.fontVariantCaps = 'small-caps'
    if (url) text.split(URL_BREAKS).forEach((part, i) => element.append(...(i ? [document.createElement('wbr')] : []), part))
    else element.append(text)
    return element
  })
}

const specsOf = (decorations: readonly Decoration[]) => decorations.map(({ spec }) => spec as ReferenceSpec & { entry?: number })

export const citationView: NodeViewConstructor = (initial, _view, _getPos, decorations): NodeView => {
  const dom = document.createElement('span')
  dom.className = 'citation'
  dom.contentEditable = 'false'
  dom.textContent = '(…)'
  let node: Node = initial
  let drawn: Span[] | undefined

  const draw = (decorations: readonly Decoration[]) => {
    const text = specsOf(decorations).find((spec) => spec.text)?.text
    // En attendant la réponse, l'ancien texte évite un clignotement.
    if (!text || text === drawn) return
    drawn = text
    dom.classList.toggle('missing', text === MISSING)
    dom.replaceChildren(...spanElements(text))
  }
  draw(decorations)

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type) return false
      node = next
      draw(decorations)
      return true
    },
    ignoreMutation: () => true,
  }
}

/** La liste des références. La pagination peut la couper entre deux références. */
export const bibliographyView: NodeViewConstructor = (node, _view, _getPos, decorations): NodeView => {
  const dom = document.createElement('div')
  dom.className = 'bibliography'
  dom.contentEditable = 'false'
  let drawn = ''
  let list: References['list'] | undefined

  const draw = (decorations: readonly Decoration[]) => {
    const specs = specsOf(decorations)
    const next = specs.find((spec) => spec.list)?.list ?? []
    const breaks = specs.flatMap(({ entry }) => entry ?? []).sort((a, b) => a - b)
    if (next === list && breaks.join() === drawn) return
    list = next
    drawn = breaks.join()
    dom.replaceChildren(
      ...next.flatMap(({ key, text }, i) => {
        const entry = document.createElement('div')
        entry.className = 'reference'
        entry.dataset.key = key
        entry.append(...spanElements(text))
        return breaks.includes(i) ? [createSpacer({ inline: false }), entry] : [entry]
      }),
    )
    dom.classList.toggle('empty', !next.length)
  }
  draw(decorations)

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type) return false
      draw(decorations)
      return true
    },
    ignoreMutation: () => true,
  }
}
