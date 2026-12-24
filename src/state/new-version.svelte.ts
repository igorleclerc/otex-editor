import { version } from '../../package.json'

const STORE = 'otex.version'

/** Au premier lancement après une mise à jour, l'accueil propose de lire ce qui a changé. */
class NewVersion {
  isShown = $state(false)

  constructor() {
    const previous = localStorage.getItem(STORE)
    // Les versions qui ne notaient pas encore la leur ont pu laisser des réglages.
    this.isShown = previous ? previous !== version : localStorage.getItem('otex.settings') !== null
    localStorage.setItem(STORE, version)
  }

  dismiss = () => {
    this.isShown = false
  }
}

export const newVersion = new NewVersion()
