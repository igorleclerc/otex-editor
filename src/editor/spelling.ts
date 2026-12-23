import type { Node } from 'prosemirror-model'
import { Plugin, PluginKey, type EditorState } from 'prosemirror-state'
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view'
import type { Language } from '../i18n/translate'

export interface Word {
  text: string
  /** Position dans le paragraphe. */
  from: number
}

/** Un signe qui sépare les mots, pour chaque position occupée par autre chose que du texte. */
const OPAQUE = '\ufffc'
/** Une adresse ou un nom de fichier reste d'un seul tenant, pour être passé en entier. */
const TOKEN = /[\p{L}\p{M}\p{N}_@/\\]+(?:['’.:@/\\_‑-]+[\p{L}\p{M}\p{N}_@/\\]+)*/gu
const NOT_A_WORD = /[\p{N}_@/\\.:]/u

/** Les mots à vérifier. Les adresses, les nombres, les sigles et le LaTeX n'en font pas partie. */
export function wordsOf(textblock: Node): Word[] {
  if (textblock.type.spec.code) return []
  const text = textblock.children.map((child) => child.text ?? OPAQUE.repeat(child.nodeSize)).join('')
  const words: Word[] = []
  for (const { index, 0: token } of text.matchAll(TOKEN)) {
    if (token.length < 2 || NOT_A_WORD.test(token) || token === token.toUpperCase()) continue
    words.push({ text: token, from: index })
  }
  return words
}

/** Sans quoi un document dans une autre langue serait souligné d'un bout à l'autre. */
const FOREIGN = { fewest: 5, words: 40, share: 0.4 }

export interface Speller {
  /** `null` si la correction est coupée. */
  language: (state: EditorState) => Language | null
  /** Parmi des mots, ceux qui sont mal écrits. */
  check: (words: string[], language: Language) => Promise<string[]>
}

interface SpellingState {
  mistakes: DecorationSet
  /** La langue de correction : celle du document, sauf s'il est visiblement écrit dans l'autre. */
  language: Language | null
  /** On écrit : le mot sous le curseur n'est pas encore fini. */
  isTyping: boolean
}

const key = new PluginKey<SpellingState>('spelling')
const PAUSE = 350

export interface Mistake {
  from: number
  to: number
  text: string
  language: Language
}

/** Le mot mal écrit où se trouve cette position. */
export function mistakeAt(state: EditorState, pos: number): Mistake | null {
  const { mistakes, language } = key.getState(state) ?? {}
  const [found] = mistakes?.find(pos, pos) ?? []
  return found && language ? { from: found.from, to: found.to, text: state.doc.textBetween(found.from, found.to), language } : null
}

class Checker {
  /** Les paragraphes ne changent jamais : un paragraphe modifié en est un autre. */
  #words = new WeakMap<Node, Word[]>()
  #verdicts: Record<Language, Map<string, boolean>> = { fr: new Map(), en: new Map() }
  #timer: ReturnType<typeof setTimeout> | undefined
  #isDestroyed = false

  constructor(
    private view: EditorView,
    private speller: Speller,
  ) {
    this.plan(0)
  }

  /** Le dictionnaire de l'utilisateur a changé. */
  restart() {
    this.#verdicts = { fr: new Map(), en: new Map() }
    this.plan(0)
  }

  plan(delay = PAUSE) {
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => void this.#run(), delay)
  }

  update(view: EditorView, previous: EditorState) {
    if (!view.state.doc.eq(previous.doc)) this.plan()
  }

  destroy() {
    this.#isDestroyed = true
    clearTimeout(this.#timer)
  }

  /** Les mots mal écrits dans cette langue, ou `null` sans dictionnaire. */
  async #wrongIn(language: Language, words: ReadonlySet<string>): Promise<Set<string> | null> {
    const verdicts = this.#verdicts[language]
    const unknown = [...words].filter((word) => !verdicts.has(word))
    if (unknown.length) {
      try {
        const wrong = new Set(await this.speller.check(unknown, language))
        for (const word of unknown) verdicts.set(word, !wrong.has(word))
      } catch {
        return null
      }
    }
    return new Set([...words].filter((word) => !verdicts.get(word)))
  }

  async #run() {
    const { doc } = this.view.state
    const declared = this.speller.language(this.view.state)
    if (!declared) return this.#show([], null)

    const found: Word[] = []
    doc.descendants((node, pos) => {
      if (!node.inlineContent) return
      let words = this.#words.get(node)
      if (!words) this.#words.set(node, (words = wordsOf(node)))
      for (const { text, from } of words) found.push({ text, from: pos + 1 + from })
    })
    const words = new Set(found.map((word) => word.text))
    let language = declared
    let wrong = await this.#wrongIn(declared, words)
    const isForeign = () => !!wrong && wrong.size / words.size > FOREIGN.share
    if (words.size >= FOREIGN.fewest && isForeign()) {
      // Beaucoup de fichiers `.tex` ne déclarent pas la langue de leur texte.
      const other = declared === 'fr' ? 'en' : 'fr'
      const wrongInOther = await this.#wrongIn(other, words)
      if (wrongInOther && wrongInOther.size < wrong!.size / 2) [language, wrong] = [other, wrongInOther]
    }
    if (this.#isDestroyed || !wrong) return
    // Le document a changé pendant la vérification : les positions ne sont plus les bonnes.
    if (this.view.state.doc !== doc) return this.plan()
    const isUnreadable = words.size >= FOREIGN.words && isForeign()
    this.#show(isUnreadable ? [] : found.filter((word) => wrong.has(word.text)), language)
  }

  #show(mistakes: Word[], language: Language | null) {
    // Toucher au texte pendant qu'un accent se compose le ferait écrire deux fois.
    if (this.view.composing) return this.plan()
    const { state } = this.view
    const now = key.getState(state)!
    const shown = new Set(now.mistakes.find().map(({ from, to }) => `${from}-${to}`))
    const isSame =
      now.language === language && shown.size === mistakes.length && mistakes.every(({ from, text }) => shown.has(`${from}-${from + text.length}`))
    if (isSame) return
    const decorations = mistakes.map(({ from, text }) => Decoration.inline(from, from + text.length, { class: 'mistake' }))
    this.view.dispatch(state.tr.setMeta(key, { mistakes: DecorationSet.create(state.doc, decorations), language }).setMeta('addToHistory', false))
  }
}

const checkers = new WeakMap<EditorView, Checker>()

/** À appeler quand les réglages ou le dictionnaire de l'utilisateur changent. */
export const checkAgain = (view: EditorView) => checkers.get(view)?.restart()

export const spelling = (speller: Speller) =>
  new Plugin<SpellingState>({
    key,
    state: {
      init: () => ({ mistakes: DecorationSet.empty, language: null, isTyping: false }),
      apply: (tr, { mistakes, language, isTyping }) => ({
        mistakes: tr.docChanged ? mistakes.map(tr.mapping, tr.doc) : mistakes,
        language,
        ...(tr.getMeta(key) as Pick<SpellingState, 'mistakes' | 'language'> | undefined),
        isTyping: tr.docChanged || (isTyping && !tr.selectionSet),
      }),
    },
    props: {
      decorations(state) {
        const { mistakes, isTyping } = key.getState(state)!
        const { from, empty } = state.selection
        if (!isTyping || !empty) return mistakes
        const current = mistakes.find(from, from)
        return current.length ? mistakes.remove(current) : mistakes
      },
    },
    view(view) {
      const checker = new Checker(view, speller)
      checkers.set(view, checker)
      return { update: (view, previous) => checker.update(view, previous), destroy: () => checker.destroy() }
    },
  })
