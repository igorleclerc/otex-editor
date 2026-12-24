import { invoke, isTauri } from '@tauri-apps/api/core'
import { setLanguage } from '../i18n/index.svelte'
import type { Language } from '../i18n/translate'
import { accentTokens, DEFAULT_ACCENT } from './accent'
import { ICON_SETS, type IconSet } from '../ui/icons/names'

export type Theme = 'light' | 'dark' | 'system'

interface Preferences {
  /** Clair par défaut : c'est le choix de la charte. */
  theme: Theme
  /** La page suit le thème sombre. Le PDF, lui, reste toujours blanc. */
  darkPage: boolean
  /** La couleur principale, en hexadécimal. */
  accent: string
  icons: IconSet
  language: Language | 'system'
  /** Enregistre dans le fichier après chaque pause. Un document sans fichier garde seulement sa copie de secours. */
  autosave: boolean
  /** Souligne les mots mal écrits. */
  spelling: boolean
}

const STORE = 'otex.settings'
const ACCENT_TOKENS = Object.keys(accentTokens('#000000'))
const DEFAULTS: Preferences = { theme: 'light', darkPage: false, accent: DEFAULT_ACCENT, icons: 'lucide', language: 'system', autosave: false, spelling: true }
const CHOICES: { [Key in Exclude<keyof Preferences, 'accent'>]: readonly Preferences[Key][] } = {
  theme: ['light', 'dark', 'system'],
  darkPage: [false, true],
  icons: ICON_SETS.map(({ id }) => id),
  language: ['system', 'fr', 'en'],
  autosave: [false, true],
  spelling: [false, true],
}

const isValid = (key: keyof Preferences, value: unknown) =>
  key === 'accent' ? /^#[\da-f]{6}$/i.test(String(value)) : (CHOICES[key] as readonly unknown[]).includes(value)

/** Une valeur inconnue, par exemple d'une version plus récente, laisse la valeur par défaut. */
export function readPreferences(stored: string | null): Preferences {
  const preferences = { ...DEFAULTS }
  try {
    const found = JSON.parse(stored ?? '{}') ?? {}
    for (const key of Object.keys(DEFAULTS) as (keyof Preferences)[]) {
      if (isValid(key, found[key])) Object.assign(preferences, { [key]: found[key] })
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
  readonly accent = $derived(this.#preferences.accent)
  readonly icons = $derived(this.#preferences.icons)
  readonly language = $derived(this.#preferences.language)
  readonly autosave = $derived(this.#preferences.autosave)
  readonly spelling = $derived(this.#preferences.spelling)

  constructor() {
    const system = matchMedia('(prefers-color-scheme: dark)')
    const follow = () => {
      this.#isSystemDark = system.matches
      this.#showTheme()
    }
    system.addEventListener('change', follow)
    follow()
    this.#showAccent()
    this.#useLanguage()
  }

  /** Le français pour qui a son système en français, l'anglais pour tous les autres. */
  #useLanguage() {
    const language = this.language === 'system' ? (/^fr\b/i.test(navigator.language) ? 'fr' : 'en') : this.language
    setLanguage(language)
    document.documentElement.lang = language
    // Les fenêtres du système et la barre de menus du Mac suivent.
    if (isTauri()) void invoke('set_language', { language })
  }

  #showTheme() {
    document.documentElement.dataset.theme = this.isDark ? 'dark' : 'light'
  }

  #showAccent() {
    const { style } = document.documentElement
    for (const name of ACCENT_TOKENS) style.removeProperty(name)
    for (const [name, color] of Object.entries(accentTokens(this.accent))) style.setProperty(name, color)
  }

  set(changes: Partial<Preferences>) {
    this.#preferences = { ...this.#preferences, ...changes }
    localStorage.setItem(STORE, JSON.stringify(this.#preferences))
    this.#showTheme()
    if (changes.accent) this.#showAccent()
    if (changes.language) this.#useLanguage()
  }

  /** Les réglages d'origine. Le dictionnaire de l'utilisateur n'en fait pas partie. */
  reset = () => this.set(DEFAULTS)
  readonly isDefault = $derived((Object.keys(DEFAULTS) as (keyof Preferences)[]).every((key) => this.#preferences[key] === DEFAULTS[key]))

  open = () => {
    this.isOpen = true
  }
}

export const settings = new Settings()
