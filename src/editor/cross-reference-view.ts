import { t } from '../i18n/index.svelte'
import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey } from 'prosemirror-state'
import { Decoration, DecorationSet, type NodeViewConstructor } from 'prosemirror-view'
import { describe, MISSING_TARGET, numberOf, targetsById, withWord, type Targets } from './targets'
import { referencesKey, type References } from './references'
import { titleParts } from './title-parts'

interface CrossReferenceSpec {
  targets?: Targets
  references?: References
}

/** Un renvoi, comme « figure 2.1 ». La pagination écrit les numéros de page. */
export const crossReferenceView: NodeViewConstructor = (node, _view, _getPos, decorations) => {
  const dom = document.createElement('span')
  dom.className = 'cross-reference'
  dom.contentEditable = 'false'

  const draw = ({ attrs }: Node, decorations: readonly Decoration[]) => {
    const { targets, references } = decorations.map(({ spec }) => spec as CrossReferenceSpec).find((spec) => spec.targets) ?? {}
    if (!targets) return
    const target = targets.get(attrs.target)
    const shown = describe(target, attrs.form)
    dom.classList.toggle('missing', !shown)
    const wasPage = dom.classList.contains('page-reference')
    dom.classList.toggle('page-reference', shown?.shows === 'page')
    if (!shown) dom.textContent = t(MISSING_TARGET)
    else if (shown.shows === 'title') dom.replaceChildren(...titleParts(shown.title, references, targets))
    else if (shown.shows === 'number') dom.textContent = withWord(shown.word, numberOf(target!))
    // Le numéro arrive avec la pagination : d'ici là, l'ancien évite un clignotement.
    else if (!wasPage) dom.textContent = withWord(shown.word, '…')
  }
  draw(node, decorations)

  return {
    dom,
    update: (next, decorations) => {
      if (next.type !== node.type) return false
      draw(next, decorations)
      return true
    },
    ignoreMutation: () => true,
  }
}

function decorate(doc: Node, references: References | undefined) {
  const decorations: Decoration[] = []
  let targets: Targets | undefined
  doc.descendants((node, pos) => {
    if (node.type.name !== 'cross_reference') return
    targets ??= targetsById(doc)
    decorations.push(Decoration.node(pos, pos + 1, {}, { targets, references } satisfies CrossReferenceSpec))
  })
  return DecorationSet.create(doc, decorations)
}

const key = new PluginKey<DecorationSet>('crossReferences')

/** Tient le texte des renvois à jour. À placer après le plugin des références, dont le texte peut figurer dans un titre. */
export const crossReferenceTexts = () =>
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
