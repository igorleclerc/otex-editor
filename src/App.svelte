<script lang="ts">
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { listen } from '@tauri-apps/api/event'
  import { onMount } from 'svelte'
  import { editor } from './editor/editor.svelte'
  import { commandSearch } from './state/command-search.svelte'
  import { session } from './state/document.svelte'
  import { news } from './state/news.svelte'
  import { print } from './state/print.svelte'
  import { recent } from './state/recent.svelte'
  import { searchPanel } from './state/search.svelte'
  import { settings } from './state/settings.svelte'
  import { templates } from './state/templates.svelte'
  import { ui } from './state/ui.svelte'
  import { zoom } from './state/zoom.svelte'
  import BandsDialog from './ui/BandsDialog.svelte'
  import Bibliography from './ui/Bibliography.svelte'
  import Dialog from './ui/Dialog.svelte'
  import CrossReferenceDialog from './ui/CrossReferenceDialog.svelte'
  import EquationEditor from './ui/EquationEditor.svelte'
  import Home from './ui/home/Home.svelte'
  import LinkDialog from './ui/LinkDialog.svelte'
  import MenuBar from './ui/MenuBar.svelte'
  import { openSettings } from './ui/settings/view.svelte'
  import { isMac } from './ui/platform'
  import Notice from './ui/Notice.svelte'
  import NewsDialog from './ui/news/NewsDialog.svelte'
  import Opening from './ui/Opening.svelte'
  import Outline from './ui/Outline.svelte'
  import PageView from './ui/PageView.svelte'
  import PdfPreview from './ui/PdfPreview.svelte'
  import PrintDialog from './ui/PrintDialog.svelte'
  import Ribbon from './ui/ribbon/Ribbon.svelte'
  import SaveTemplateDialog from './ui/SaveTemplateDialog.svelte'
  import SettingsDialog from './ui/settings/SettingsDialog.svelte'
  import SidePanel from './ui/SidePanel.svelte'
  import StatusBar from './ui/StatusBar.svelte'
  import TitleBar from './ui/TitleBar.svelte'
  import TitlePageWizard from './ui/TitlePageWizard.svelte'

  onMount(() => {
    if (isTauri()) {
      // Ce que macOS demande depuis le Finder et depuis la barre en haut de l'écran.
      void listen('document-requested', session.openRequestedDocument)
      void listen<string>('menu', ({ payload }) => {
        if (document.querySelector('dialog[open]')) return
        if (payload === 'quit') void session.close()
        else if (payload === 'about') openSettings('about')
        else if (payload === 'settings') settings.open()
      })
    }
    // La fenêtre reste cachée derrière l'écran d'accueil jusqu'à cet appel.
    void Promise.all([recent.load(), templates.load(), session.openStartupDocument()]).then(async () => {
      if (isTauri()) {
        await invoke('finish_startup')
        await session.offerRecovery()
      }
      news.welcome()
    })
    return session.watchWindow()
  })

  $effect(() => session.protect())

  $effect(() => {
    if (isTauri()) void getCurrentWindow().setTitle(session.title)
  })

  /** Les raccourcis qui marchent aussi sur l'écran d'accueil. */
  const everywhere: Record<string, () => void> = { n: session.create, o: session.open, ',': settings.open }
  const shortcuts: Record<string, () => void> = {
    ...everywhere,
    s: session.save,
    'shift+s': session.saveAs,
    p: print.open,
    f: searchPanel.find,
    [isMac ? 'shift+h' : 'h']: searchPanel.replace,
    k: commandSearch.open,
    'shift+k': editor.editLink,
    '-': zoom.out,
    '=': zoom.in,
    '+': zoom.in,
    'shift++': zoom.in,
  }

  function onkeydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    const mod = (isMac ? event.metaKey : event.ctrlKey) && !event.altKey
    if (mod) {
      // Sur un clavier français, le zéro du haut demande la touche Maj.
      const isZero = event.code === 'Digit0' || event.code === 'Numpad0'
      const available = ui.homeOpen ? everywhere : isZero ? { [key]: zoom.reset } : shortcuts
      const action = session.opening === null && available[event.shiftKey && !isZero ? `shift+${key}` : key]
      if (action) {
        event.preventDefault()
        if (!event.repeat && !document.querySelector('dialog[open]')) action()
      }
    } else if (key === 'f3' && searchPanel.isOpen) {
      event.preventDefault()
      if (event.shiftKey) searchPanel.previous()
      else searchPanel.next()
    }
    // Recharger la page effacerait le document sans prévenir.
    if (import.meta.env.PROD && (key === 'f5' || (mod && key === 'r'))) event.preventDefault()
  }
</script>

<!-- Le menu du navigateur propose de recharger la page, ce qui effacerait le document. -->
<svelte:document
  oncontextmenu={(event) => {
    if (import.meta.env.PROD && !(event.target as Element).closest('input, textarea')) event.preventDefault()
  }}
/>
<!-- Un fichier déposé hors de la page remplacerait toute l'interface. -->
<svelte:window
  {onkeydown}
  ondragover={(event) => event.preventDefault()}
  ondrop={(event) => event.preventDefault()}
/>

<div class="app">
  <TitleBar />
  <!-- L'écran d'accueil recouvre l'éditeur, qui garde sa place dans le document. -->
  <div class="content">
    <div class="editor" inert={ui.homeOpen || session.opening !== null}>
      <MenuBar />
      <Ribbon />
      <div class="workspace">
        <div class="body" inert={ui.previewOpen}>
          {#if ui.outlineOpen}<Outline />{/if}
          <PageView />
          {#if ui.sidePanelOpen}<SidePanel />{/if}
        </div>
        {#if ui.previewOpen}<PdfPreview />{/if}
      </div>
      {#if ui.statusBarOpen}<StatusBar />{/if}
    </div>
    {#if ui.homeOpen}<Home />{/if}
    {#if session.opening !== null}<Opening name={session.opening} />{/if}
  </div>
</div>
<BandsDialog />
<Bibliography />
<Dialog />
<CrossReferenceDialog />
<EquationEditor />
<LinkDialog />
<NewsDialog />
<PrintDialog />
<SaveTemplateDialog />
<SettingsDialog />
<TitlePageWizard />
<Notice />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .content {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .editor {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .workspace {
    position: relative;
    flex: 1;
    min-height: 0;
  }
  .body {
    display: flex;
    height: 100%;
  }
</style>
