export type RibbonTab = 'home' | 'insert' | 'references' | 'layout' | 'view'

export type HomeView = 'home' | 'templates' | 'recent'

/** État de l'interface partagé entre le ruban, les panneaux et la barre d'état. */
class UiState {
  ribbonTab = $state<RibbonTab>('home')
  /** L'écran d'accueil occupe la fenêtre. */
  homeOpen = $state(true)
  homeView = $state<HomeView>('home')
  /** Le PDF occupe la place du document. */
  previewOpen = $state(false)
  outlineOpen = $state(true)
  sidePanelOpen = $state(true)
  statusBarOpen = $state(true)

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
}

export const ui = new UiState()
