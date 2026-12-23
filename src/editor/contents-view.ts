import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type NodeViewConstructor } from 'prosemirror-view'
import { targetsById, type Targets } from './targets'
import { listEntries, type ListEntry } from './outline'
import { createSpacer } from './page-spacer'
import { referencesKey, type References } from './references'
import { titleParts } from './title-parts'

interface ContentsSpec {
  entries?: ListEntry[]
  references?: References
  targets?: Targets
  entry?: number
}

/** Un titre qui contient un renvoi change avec la cible de celui-ci. */
const hasCrossReference = (title: Node) => title.children.some((child) => child.type.name === 'cross_reference')

function drawEntry({ level, number, title }: ListEntry, references: References | undefined, targets: Targets) {
  const row = document.createElement('div')
  row.className = 'contents-entry'
  row.dataset.level = String(level)
  const text = document.createElement('span')
  text.className = 'title'
  if (number) text.append(Object.assign(document.createElement('span'), { className: 'number', textContent: number }))
  text.append(...titleParts(title, references, targets))
  row.append(text, Object.assign(document.createElement('span'), { className: 'page' }))
  return row
}

/** La table des matières et les listes. La pagination écrit leurs numéros de page et peut les couper entre deux lignes. */
export const contentsView: NodeViewConstructor = (node, view, _getPos, decorations) => {
  const dom = document.createElement('div')
  dom.className = 'contents'
  dom.contentEditable = 'false'
  let drawn: { entries: ListEntry[]; references?: References; breaks: string } | null = null

  const draw = (decorations: readonly Decoration[]) => {
    const specs = decorations.map(({ spec }) => spec as ContentsSpec)
    const { entries = [], references, targets = new Map() } = specs.find((spec) => spec.entries) ?? {}
    const breaks = specs.flatMap(({ entry }) => entry ?? [])
    const isSame =
      drawn?.references === references &&
      drawn?.breaks === breaks.join() &&
      drawn.entries.length === entries.length &&
      entries.every(({ level, number, title }, i) => {
        const before = drawn!.entries[i]
        return before.level === level && before.number === number && before.title.eq(title) && !hasCrossReference(title)
      })
    if (isSame) return
    drawn = { entries, references, breaks: breaks.join() }
    // Les numéros de page arrivent avec la pagination : d'ici là, les anciens évitent un clignotement.
    const pages = [...dom.querySelectorAll('.page')].map((page) => page.textContent)
    dom.replaceChildren(
      ...entries.flatMap((entry, i) => {
        const row = drawEntry(entry, references, targets)
        row.querySelector('.page')!.textContent = pages[i] ?? ''
        let block = row
        if (node.attrs.title && !i) {
          // Le titre et la première ligne restent sur la même page.
          const heading = Object.assign(document.createElement('h1'), { textContent: node.attrs.title })
          heading.classList.toggle('section', !view.state.doc.attrs.hasChapters)
          block = document.createElement('div')
          block.append(heading, row)
        }
        return breaks.includes(i) ? [createSpacer({ inline: false }), block] : [block]
      }),
    )
    dom.classList.toggle('empty', !entries.length)
  }
  dom.dataset.kind = node.attrs.kind
  draw(decorations)

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type || next.attrs.kind !== node.attrs.kind || next.attrs.title !== node.attrs.title) return false
      draw(decorations)
      return true
    },
    ignoreMutation: () => true,
  }
}

function decorate(doc: Node, references: References | undefined) {
  const decorations: Decoration[] = []
  let targets: Targets | undefined
  doc.forEach((node, pos) => {
    if (node.type.name !== 'contents') return
    targets ??= targetsById(doc)
    const spec: ContentsSpec = { entries: listEntries(doc, node.attrs.kind, node.attrs.depth), references, targets }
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
