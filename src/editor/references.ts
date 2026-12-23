import type { LatexSettings } from './from-tex'
import type { DrawingResult } from './latex-preview'
import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorStateConfig } from 'prosemirror-state'
import { Decoration, DecorationSet } from 'prosemirror-view'
import { t } from '../i18n/index.svelte'
import type { Language } from '../i18n/translate'
import { rawCitations } from './latex-paint'
import { usedFields, type CitationStyle, type Source } from './sources'

/** Une source dans une citation, avec les pages citées. */
export interface CitedItem {
  key: string
  page: string
  /** L'auteur fait partie de la phrase : « Lamport (1994) ». */
  prose?: boolean
}

/** Un morceau de texte mis en forme par le style de citation. */
export interface Span {
  text: string
  bold?: boolean
  italic?: boolean
  small_caps?: boolean
  superscript?: boolean
  url?: string
}

/** Le texte des citations et de la liste des références. */
export interface References {
  /** Par citation, telle que l'écrit `citationId`. */
  citations: ReadonlyMap<string, Span[]>
  list: Reference[]
  /** Les lignes d'une référence sont en retrait, sauf la première. */
  hanging: boolean
}

export interface Reference {
  key: string
  /** Le numéro, pour les styles qui l'écrivent dans la marge. */
  label: Span[]
  text: Span[]
}

export const NO_REFERENCES: References = { citations: new Map(), list: [], hanging: false }
/** Une citation dont toutes les sources ont disparu, par exemple après un collage depuis un autre document. */
export const MISSING: Span[] = [{ get text() { return t('(source absente)') } }]

/** Où couper une adresse web trop longue pour la ligne, à l'écran comme dans le PDF. */
export const URL_BREAKS = /(?<=[/.?&=_-])(?=[^/])/

export const citationId = (items: CitedItem[]) => JSON.stringify(items.map(({ key, page, prose }) => [key, page, ...(prose ? [prose] : [])]))

/** Largeur de la marge où s'écrivent les numéros, en `em`. `0` si le style n'en a pas. */
export const labelWidth = (list: Reference[]) => {
  const longest = Math.max(0, ...list.map(({ label }) => label.map(({ text }) => text).join('').length))
  return longest && longest * 0.5 + 0.5
}

interface Request {
  style: CitationStyle
  language: Language
  sources: Source[]
  citations: CitedItem[][]
}

/** Les citations différentes du document, dans l'ordre, et leurs sources. */
function requestFor(doc: Node): Request {
  const citations = new Map<string, CitedItem[]>()
  const known = new Set((doc.attrs.sources as Source[]).map(({ key }) => key))
  doc.descendants((node) => {
    if (node.type.name === 'citation') citations.set(citationId(node.attrs.items), node.attrs.items)
    const latex = node.type.name === 'latex_block' ? node.textContent : node.type.name === 'latex_inline' ? node.attrs.latex : ''
    if (!latex.includes('cite')) return
    for (const items of rawCitations(latex)) if (items.every(({ key }) => known.has(key))) citations.set(citationId(items), items)
  })
  const cited = new Set([...citations.values()].flat().map(({ key }) => key))
  return {
    style: doc.attrs.citationStyle,
    language: doc.attrs.language,
    sources: (doc.attrs.sources as Source[]).filter(({ key }) => cited.has(key)).map(usedFields),
    citations: [...citations.values()],
  }
}

async function format(request: Request): Promise<References> {
  const { sources, citations } = request
  if (!citations.length) return NO_REFERENCES
  // Hors de l'application, pendant le développement, il n'y a pas de quoi mettre en forme.
  const answer = isTauri()
    ? await invoke<Omit<References, 'citations'> & { citations: Span[][] }>('format_references', { ...request })
    : {
        citations: citations.map((items) => [{ text: `(${items.map(({ key }) => key).join(' ; ')})` }]),
        list: sources.map(({ key, title = '' }) => ({ key, label: [], text: [{ text: title }] })),
        hanging: true,
      }
  return {
    ...answer,
    citations: new Map(citations.map((items, i) => [citationId(items), answer.citations[i].length ? answer.citations[i] : MISSING])),
  }
}

export const formatReferences = (doc: Node) => format(requestFor(doc))

/** Une seule source, telle qu'elle apparaîtra dans la liste. */
export async function formatSource(source: Source, style: CitationStyle, language: Language): Promise<Span[]> {
  const { list } = await format({ style, language, sources: [usedFields(source)], citations: [[{ key: source.key, page: '' }]] })
  return list[0]?.text ?? []
}

interface State {
  references: References
  /** Ce qui a été demandé pour obtenir `references`. */
  request: string
  decorations: DecorationSet
}

export const referencesKey = new PluginKey<State>('references')

/** Transmet leur texte aux vues des citations et de la liste. `undefined` tant qu'il n'est pas connu. */
export interface ReferenceSpec {
  text?: Span[]
  references?: References
}

function decorate(doc: Node, references: References) {
  const decorations: Decoration[] = []
  doc.descendants((node, pos) => {
    let spec: ReferenceSpec
    if (node.type.name === 'citation') spec = { text: references.citations.get(citationId(node.attrs.items)) }
    else if (node.type.name === 'bibliography') spec = { references }
    else return
    decorations.push(Decoration.node(pos, pos + 1, {}, spec))
  })
  return DecorationSet.create(doc, decorations)
}

export type Answer = Pick<State, 'references' | 'request'>

/** Ce qu'on sait d'un document avant de le montrer, donné à la création de l'état. */
export interface Known extends EditorStateConfig {
  latex?: LatexSettings
  drawings?: ReadonlyMap<string, DrawingResult>
  references?: Answer
}

/** Le texte des citations d'un document qui n'est pas encore à l'écran. */
export async function prepareReferences(doc: Node): Promise<Answer> {
  const wanted = requestFor(doc)
  return { references: await format(wanted), request: JSON.stringify(wanted) }
}

/** Garde le texte des citations à jour. L'application le calcule à part : il arrive un instant après la frappe. */
export const references = () =>
  new Plugin<State>({
    key: referencesKey,
    state: {
      init: (config, { doc }) => {
        // Déjà prêt, le texte des citations évite de mettre en page un long document deux fois à son ouverture.
        const { references, request } = (config as Known).references ?? { references: NO_REFERENCES, request: '' }
        return { references, request, decorations: decorate(doc, references) }
      },
      apply: (tr, state) => {
        const answer: Answer | undefined = tr.getMeta(referencesKey)
        if (!answer && !tr.docChanged) return state
        const { references, request } = answer ?? state
        return { references, request, decorations: decorate(tr.doc, references) }
      },
    },
    props: {
      decorations: (state) => referencesKey.getState(state)?.decorations,
    },
    view: (view) => {
      let pending: string | null = null
      const update = () => {
        const wanted = requestFor(view.state.doc)
        const request = JSON.stringify(wanted)
        if (request === pending) return
        if (request === referencesKey.getState(view.state)!.request) {
          pending = null
          return
        }
        pending = request
        void format(wanted).then((references) => {
          // Le document a encore changé, ou la vue n'existe plus.
          if (pending !== request) return
          pending = null
          view.dispatch(view.state.tr.setMeta(referencesKey, { references, request }).setMeta('addToHistory', false))
        })
      }
      update()
      return {
        update: (_, previous) => {
          if (previous.doc !== view.state.doc) update()
        },
        destroy: () => (pending = null),
      }
    },
  })
