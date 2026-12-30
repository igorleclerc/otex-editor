import type { EditorView } from 'prosemirror-view'

/** Ce qu'on garde prêt autour de l'écran, en hauteurs d'écran. */
const MARGIN = 1.5

/**
 * Leur hauteur peut changer sans que leur texte change, ou leur dessin sort de leur cadre : une note se place
 * en bas de la feuille, et un espace entre deux pages disparaît pendant les mesures.
 */
const UNSTABLE = '.page-spacer, .footnote, .page-reference, [data-page-of], .latex-block, .latex-inline'
const NEVER = '.page-spacer, .part-edge, .page-break, .contents, .bibliography, .latex-block'

/** La hauteur du contenu, sans les marges intérieures. À la différence du cadre, elle ne dépend pas du grossissement. */
function contentHeight(block: HTMLElement): number {
  const { boxSizing, height, paddingTop, paddingBottom, borderTopWidth, borderBottomWidth } = getComputedStyle(block)
  const edges = boxSizing === 'border-box' ? [paddingTop, paddingBottom, borderTopWidth, borderBottomWidth] : []
  return edges.reduce((left, edge) => left - parseFloat(edge), parseFloat(height))
}

/**
 * Les éléments loin de l'écran ne sont ni dessinés ni remis en page : ils gardent seulement leur hauteur, mesurée
 * avant. Sans cela, chaque lettre remettrait en page tout le document. Un navigateur qui ne connaît pas
 * `content-visibility` les traite comme les autres.
 */
export class FarBlocks {
  readonly #view: EditorView
  #far = new Set<HTMLElement>()

  constructor(view: EditorView) {
    this.#view = view
  }

  /** ProseMirror prendrait ces changements pour ceux de l'auteur. */
  #silently(change: () => void) {
    const { domObserver } = this.#view as unknown as { domObserver: { stop(): void; start(): void } }
    domObserver.stop()
    change()
    domObserver.start()
  }

  #show(block: HTMLElement) {
    block.classList.remove('far')
    block.style.containIntrinsicBlockSize = ''
    if (!block.getAttribute('style')) block.removeAttribute('style')
    this.#far.delete(block)
  }

  /** Remet en page les éléments de premier niveau entre ces deux positions. */
  show(from: number, to = from) {
    if (!this.#far.size) return
    const blocks: HTMLElement[] = []
    // Une position au début d'un élément désigne cet élément : le passage ne doit pas être vide.
    this.#view.state.doc.nodesBetween(Math.max(0, from), Math.min(to + 1, this.#view.state.doc.content.size), (_, pos) => {
      const dom = this.#view.nodeDOM(pos) as HTMLElement
      if (this.#far.has(dom)) blocks.push(dom)
      return false
    })
    if (blocks.length) this.#silently(() => blocks.forEach((block) => this.#show(block)))
  }

  showAll() {
    if (this.#far.size) this.#silently(() => [...this.#far].forEach((block) => this.#show(block)))
  }

  /** À appeler quand la page est à jour et quand elle défile. */
  settle() {
    const screen = this.#view.dom.closest('main')?.getBoundingClientRect()
    if (!screen?.height) return
    const top = screen.top - MARGIN * screen.height
    const bottom = screen.bottom + MARGIN * screen.height
    const near: HTMLElement[] = []
    const far: { block: HTMLElement; height: string }[] = []
    for (const block of this.#view.dom.children as HTMLCollectionOf<HTMLElement>) {
      const rect = block.getBoundingClientRect()
      const isFar = rect.bottom < top || rect.top > bottom
      if (this.#far.has(block)) {
        if (!isFar) near.push(block)
      } else if (isFar && !block.matches(NEVER) && !block.querySelector(UNSTABLE)) {
        far.push({ block, height: `${contentHeight(block)}px` })
      }
    }
    if (!near.length && !far.length) return
    this.#silently(() => {
      near.forEach((block) => this.#show(block))
      for (const { block, height } of far) {
        block.style.containIntrinsicBlockSize = height
        block.classList.add('far')
        this.#far.add(block)
      }
      // ProseMirror a pu remplacer un élément.
      for (const block of this.#far) if (!block.isConnected) this.#far.delete(block)
    })
  }
}
