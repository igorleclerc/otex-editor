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
  /** La page au milieu de l'aperçu PDF. */
  previewPage = $state(1)
  outlineOpen = $state(true)
  sidePanelOpen = $state(true)
  statusBarOpen = $state(true)

  openPreview = () => {
    this.ribbonTab = 'view'
    if (!this.previewOpen) this.previewPage = 1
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
