import { t } from '../i18n/index.svelte'
import type { Node } from 'prosemirror-model'
import { describe, MISSING_TARGET, numberOf, withWord, type Targets } from './targets'
import { mathMarkup } from './math-markup'
import { citationId, MISSING, type References } from './references'

/** Un titre ou une légende repris ailleurs dans la page, sans gras ni italique, comme dans le PDF. */
export function titleParts(title: Node, references: References | undefined, targets: Targets): (string | HTMLElement)[] {
  return title.children.map((child) => {
    if (child.isText) return child.text!
    switch (child.type.name) {
      case 'footnote':
        return ''
      case 'citation':
        return (references?.citations.get(citationId(child.attrs.items)) ?? MISSING).map(({ text }) => text).join('')
      case 'cross_reference': {
        const target = targets.get(child.attrs.target)
        const shown = describe(target, child.attrs.form)
        if (!shown) return t(MISSING_TARGET)
        // Un titre qui en cite un autre pourrait se citer lui-même sans fin.
        return shown.shows === 'number' ? withWord(shown.word, numberOf(target!)) : '…'
      }
      case 'latex_inline':
        return child.attrs.text
      case 'inline_equation': {
        const formula = document.createElement('span')
        formula.innerHTML = mathMarkup(`\\textstyle ${child.attrs.latex}`)
        return formula
      }
      default:
        return ' '
    }
  })
}
