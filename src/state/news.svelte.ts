import { version } from '../../package.json'
import { ui } from './ui.svelte'

const STORE = 'otex.version'

/** La fenêtre « Nouveautés », qui s'ouvre seule une fois après chaque mise à jour. */
class News {
  isOpen = $state(false)
  /** Ouverte par OTex, et non depuis le menu Aide. */
  isWelcome = $state(false)
  #isUpdated: boolean

  constructor() {
    const previous = localStorage.getItem(STORE)
    // Les versions qui ne notaient pas encore la leur ont pu laisser des réglages.
    this.#isUpdated = previous ? previous !== version : localStorage.getItem('otex.settings') !== null
    if (!this.#isUpdated) localStorage.setItem(STORE, version)
  }

  open = () => {
    this.isWelcome = false
    this.isOpen = true
  }

  /** Au démarrage. Si un document s'ouvre directement, la fenêtre attend le prochain passage par l'accueil. */
  welcome = () => {
    if (!this.#isUpdated || !ui.homeOpen) return
    this.#isUpdated = false
    localStorage.setItem(STORE, version)
    this.isWelcome = true
    this.isOpen = true
  }

  close = () => {
    this.isOpen = false
  }
}

export const news = new News()
