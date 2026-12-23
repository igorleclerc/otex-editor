/** Ce que LaTeX prépare pour la page : d'ici là, les schémas manquent et la mise en page est une estimation. */
class LatexWork {
  #count = $state(0)
  readonly isRunning = $derived(this.#count > 0)

  async during<T>(work: Promise<T>): Promise<T> {
    this.#count++
    try {
      return await work
    } finally {
      this.#count--
    }
  }
}

export const latexWork = new LatexWork()
