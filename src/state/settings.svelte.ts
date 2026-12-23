import type { IconSet } from '../ui/icons/sets'

export type Theme = 'light' | 'dark' | 'system'

interface Preferences {
  /** Clair par défaut : c'est le choix de la charte. */
  theme: Theme
  /** La page suit le thème sombre. Le PDF, lui, reste toujours blanc. */
  darkPage: boolean
  icons: IconSet
  /** Enregistre dans le fichier après chaque pause. Un document sans fichier garde seulement sa copie de secours. */
  autosave: boolean
}

const STORE = 'otex.settings'
const DEFAULTS: Preferences = { theme: 'light', darkPage: false, icons: 'lucide', autosave: false }
const CHOICES: { [Key in keyof Preferences]: readonly Preferences[Key][] } = {
  theme: ['light', 'dark', 'system'],
  darkPage: [false, true],
  icons: ['lucide', 'phosphor', 'phosphor-duotone', 'tabler'],
  autosave: [false, true],
}

/** Une valeur inconnue, par exemple d'une version plus récente, laisse la valeur par défaut. */
export function readPreferences(stored: string | null): Preferences {
  const preferences = { ...DEFAULTS }
  try {
    const found = JSON.parse(stored ?? '{}') ?? {}
    for (const key of Object.keys(DEFAULTS) as (keyof Preferences)[]) {
      if ((CHOICES[key] as readonly unknown[]).includes(found[key])) Object.assign(preferences, { [key]: found[key] })
    }
  } catch {
    // Des réglages abîmés ne doivent pas empêcher l'application de s'ouvrir.
  }
  return preferences
}

/** Les réglages de l'application, gardés d'un jour à l'autre. */
class Settings {
  #preferences = $state.raw(readPreferences(localStorage.getItem(STORE)))
  #isSystemDark = $state(false)
  /** La fenêtre des réglages est ouverte. */
  isOpen = $state(false)

  readonly theme = $derived(this.#preferences.theme)
  readonly isDark = $derived(this.theme === 'system' ? this.#isSystemDark : this.theme === 'dark')
  readonly darkPage = $derived(this.#preferences.darkPage)
  readonly icons = $derived(this.#preferences.icons)
  readonly autosave = $derived(this.#preferences.autosave)

  constructor() {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => {
      this.#isSystemDark = system.matches
      this.#showTheme()
    }
    system.addEventListener('change', follow)
    follow()
  }

  #showTheme() {
    document.documentElement.dataset.theme = this.isDark ? 'dark' : 'light'
  }

  set(changes: Partial<Preferences>) {
    this.#preferences = { ...this.#preferences, ...changes }
    localStorage.setItem(STORE, JSON.stringify(this.#preferences))
    this.#showTheme()
  }

  open = () => {
    this.isOpen = true
  }
}

export const settings = new Settings()
