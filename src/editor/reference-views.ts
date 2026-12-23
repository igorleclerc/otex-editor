import type { Node } from 'prosemirror-model'
import type { Decoration, NodeView, NodeViewConstructor } from 'prosemirror-view'
import { createSpacer } from './page-spacer'
import { labelWidth, MISSING, NO_REFERENCES, URL_BREAKS, type References, type ReferenceSpec, type Span } from './references'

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
export const bibliographyView: NodeViewConstructor = (node, view, _getPos, decorations): NodeView => {
  const dom = document.createElement('div')
  dom.className = 'bibliography'
  dom.contentEditable = 'false'
  let drawn = ''
  let references: References | undefined
  const { title } = node.attrs

  const draw = (decorations: readonly Decoration[]) => {
    const specs = specsOf(decorations)
    const next = specs.find((spec) => spec.references)?.references ?? NO_REFERENCES
    const breaks = specs.flatMap(({ entry }) => entry ?? []).sort((a, b) => a - b)
    if (next === references && breaks.join() === drawn) return
    references = next
    const width = labelWidth(next.list)
    dom.style.setProperty('--label-width', `${width}em`)
    dom.classList.toggle('numbered', width > 0)
    dom.classList.toggle('hanging', next.hanging)
    drawn = breaks.join()
    dom.replaceChildren(
      ...next.list.flatMap(({ key, label, text }, i) => {
        const entry = document.createElement('div')
        entry.className = 'reference'
        entry.dataset.key = key
        if (label.length) {
          const number = document.createElement('span')
          number.className = 'number'
          number.append(...spanElements(label))
          entry.append(number)
        }
        entry.append(...spanElements(text))
        let block = entry
        if (title && !i) {
          // Le titre et la première source restent sur la même page.
          const heading = document.createElement('h1')
          heading.classList.toggle('section', !view.state.doc.attrs.hasChapters)
          heading.textContent = title
          block = document.createElement('div')
          block.append(heading, entry)
        }
        return breaks.includes(i) ? [createSpacer({ inline: false }), block] : [block]
      }),
    )
    dom.classList.toggle('empty', !next.list.length)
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
