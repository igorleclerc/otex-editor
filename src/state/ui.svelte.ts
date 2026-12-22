export type Theme = 'light' | 'dark'
export type RibbonTab = 'home' | 'insert' | 'references' | 'layout' | 'view'

export type HomeView = 'home' | 'templates' | 'recent'

const THEME_KEY = 'otex.theme'

/** État de l'interface partagé entre le ruban, les panneaux et la barre d'état. */
class UiState {
  theme = $state<Theme>(localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light')
  ribbonTab = $state<RibbonTab>('home')
  /** L'écran d'accueil occupe la fenêtre. */
  homeOpen = $state(true)
  homeView = $state<HomeView>('home')
  /** Le PDF occupe la place du document. */
  previewOpen = $state(false)
  outlineOpen = $state(true)
  sidePanelOpen = $state(true)
  statusBarOpen = $state(true)

  constructor() {
    this.setTheme(this.theme)
  }

  openPreview = () => {
    this.ribbonTab = 'view'
    this.previewOpen = true
  }

  closePreview = () => {
    this.previewOpen = false
  }

  /** Les outils des autres onglets agissent sur le document : ils le font revenir. */
  showRibbonTab(tab: RibbonTab) {
    this.ribbonTab = tab
    if (tab !== 'view') this.closePreview()
  }

  /** Clair par défaut, sans suivre le système : c'est le choix de la charte. */
  setTheme(theme: Theme) {
    this.theme = theme
    document.documentElement.dataset.theme = theme
    localStorage.setItem(THEME_KEY, theme)
  }
}

export const ui = new UiState()
