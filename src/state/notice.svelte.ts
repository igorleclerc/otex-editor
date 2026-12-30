/** Le temps de lire une phrase. */
const DURATION = 8000

/** Un court message en bas de la fenêtre, qui n'attend pas de réponse. */
class Notice {
  text = $state<string | null>(null)
  #timer: ReturnType<typeof setTimeout> | undefined

  show(text: string) {
    clearTimeout(this.#timer)
    this.text = text
    this.#timer = setTimeout(this.close, DURATION)
  }

  close = () => {
    clearTimeout(this.#timer)
    this.text = null
  }
}

export const notice = new Notice()
