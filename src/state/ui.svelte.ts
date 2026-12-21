export type Theme = 'light' | 'dark'

const THEME_KEY = 'otex.theme'

/** État de l'interface partagé entre le ruban, les panneaux et la barre d'état. */
class UiState {
  theme = $state<Theme>(localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')
  outlineOpen = $state(true)
  sidePanelOpen = $state(true)
  statusBarOpen = $state(true)

  constructor() {
    this.setTheme(this.theme)
  }

  /** Clair par défaut, sans suivre le système : c'est le choix de la charte. */
  setTheme(theme: Theme) {
    this.theme = theme
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }
}

export const ui = new UiState()
