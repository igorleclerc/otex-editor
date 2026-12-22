import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type NodeViewConstructor } from 'prosemirror-view'
import { mathMarkup } from './math-markup'
import { listEntries, type ListEntry } from './outline'
import { createSpacer } from './pagination'
import { citationId, MISSING, referencesKey, type References } from './references'

interface ContentsSpec {
  entries?: ListEntry[]
  references?: References
  entry?: number
}

/** Le texte d'une ligne, sans gras ni italique, comme dans le PDF. */
function titleParts(title: Node, references: References | undefined): (string | HTMLElement)[] {
  return title.children.map((child) => {
    if (child.isText) return child.text!
    if (child.type.name === 'footnote') return ''
    if (child.type.name === 'citation') {
      return (references?.citations.get(citationId(child.attrs.items)) ?? MISSING).map(({ text }) => text).join('')
    }
    if (child.type.name !== 'inline_equation') return ' '
    const formula = document.createElement('span')
    formula.innerHTML = mathMarkup(`\\textstyle ${child.attrs.latex}`)
    return formula
  })
}

function drawEntry({ level, number, title }: ListEntry, references: References | undefined) {
  const row = document.createElement('div')
  row.className = 'contents-entry'
  row.dataset.level = String(level)
  const text = document.createElement('span')
  text.className = 'title'
  if (number) text.append(Object.assign(document.createElement('span'), { className: 'number', textContent: number }))
  text.append(...titleParts(title, references))
  row.append(text, Object.assign(document.createElement('span'), { className: 'page' }))
  return row
}

/** La table des matières et les listes. La pagination écrit leurs numéros de page et peut les couper entre deux lignes. */
export const contentsView: NodeViewConstructor = (node, _view, _getPos, decorations) => {
  const dom = document.createElement('div')
  dom.className = 'contents'
  dom.contentEditable = 'false'
  let drawn: { entries: ListEntry[]; references?: References; breaks: string } | null = null

  const draw = (decorations: readonly Decoration[]) => {
    const specs = decorations.map(({ spec }) => spec as ContentsSpec)
    const { entries = [], references } = specs.find((spec) => spec.entries) ?? {}
    const breaks = specs.flatMap(({ entry }) => entry ?? [])
    const isSame =
      drawn?.references === references &&
      drawn?.breaks === breaks.join() &&
      drawn.entries.length === entries.length &&
      entries.every(({ level, number, title }, i) => {
        const before = drawn!.entries[i]
        return before.level === level && before.number === number && before.title.eq(title)
      })
    if (isSame) return
    drawn = { entries, references, breaks: breaks.join() }
    // Les numéros de page arrivent avec la pagination : d'ici là, les anciens évitent un clignotement.
    const pages = [...dom.querySelectorAll('.page')].map((page) => page.textContent)
    dom.replaceChildren(
      ...entries.flatMap((entry, i) => {
        const row = drawEntry(entry, references)
        row.querySelector('.page')!.textContent = pages[i] ?? ''
        return breaks.includes(i) ? [createSpacer({ inline: false }), row] : [row]
      }),
    )
    dom.classList.toggle('empty', !entries.length)
  }
  dom.dataset.kind = node.attrs.kind
  draw(decorations)

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type || next.attrs.kind !== node.attrs.kind) return false
      draw(decorations)
      return true
    },
    ignoreMutation: () => true,
  }
}

function decorate(doc: Node, references: References | undefined) {
  const decorations: Decoration[] = []
  doc.forEach((node, pos) => {
    if (node.type.name !== 'contents') return
    const spec: ContentsSpec = { entries: listEntries(doc, node.attrs.kind, node.attrs.depth), references }
    decorations.push(Decoration.node(pos, pos + 1, {}, spec))
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey<DecorationSet>('contents')

/** Tient les lignes à jour. À placer après le plugin des références, dont le texte peut figurer dans un titre. */
export const contents = () =>
  new Plugin<DecorationSet>({
    key,
    state: {
      init: (_, state) => decorate(state.doc, referencesKey.getState(state)?.references),
      apply: (tr, set, before, state) => {
        const references = referencesKey.getState(state)?.references
        return tr.docChanged || references !== referencesKey.getState(before)?.references ? decorate(tr.doc, references) : set
      },
    },
    props: { decorations: (state) => key.getState(state) },
  })
