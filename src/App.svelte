<script lang="ts">
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { onMount } from 'svelte'
  import { dialog } from './state/dialog.svelte'
  import { session } from './state/document.svelte'
  import { ui } from './state/ui.svelte'
  import Bibliography from './ui/Bibliography.svelte'
  import Dialog from './ui/Dialog.svelte'
  import CrossReferenceDialog from './ui/CrossReferenceDialog.svelte'
  import EquationEditor from './ui/EquationEditor.svelte'
  import MenuBar from './ui/MenuBar.svelte'
  import Outline from './ui/Outline.svelte'
  import PageView from './ui/PageView.svelte'
  import PdfPreview from './ui/PdfPreview.svelte'
  import Ribbon from './ui/ribbon/Ribbon.svelte'
  import SidePanel from './ui/SidePanel.svelte'
  import StatusBar from './ui/StatusBar.svelte'
  import TitleBar from './ui/TitleBar.svelte'
  import TitlePageWizard from './ui/TitlePageWizard.svelte'

  onMount(() => {
    // La fenêtre reste cachée derrière l'écran d'accueil jusqu'à cet appel.
    if (isTauri()) void invoke('finish_startup')
    return session.watchWindow()
  })

  $effect(() => {
    if (isTauri()) void getCurrentWindow().setTitle(session.title)
  })

  const shortcuts: Record<string, () => void> = {
    n: session.create,
    o: session.open,
    s: session.save,
    'shift+s': session.saveAs,
  }

  function onkeydown(event: KeyboardEvent) {
    const key = event.key.toLowerCase()
    const mod = (event.ctrlKey || event.metaKey) && !event.altKey
    if (mod) {
      const action = shortcuts[event.shiftKey ? `shift+${key}` : key]
      if (action) {
        event.preventDefault()
        if (!dialog.current && !event.repeat) action()
      }
    }
    // Recharger la page effacerait le document sans prévenir.
    if (import.meta.env.PROD && (key === 'f5' || (mod && key === 'r'))) event.preventDefault()
  }
</script>

<!-- Un fichier déposé hors de la page remplacerait toute l'interface. -->
<svelte:window
  {onkeydown}
  ondragover={(event) => event.preventDefault()}
  ondrop={(event) => event.preventDefault()}
/>

<div class="app">
  <TitleBar />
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
<Bibliography />
<Dialog />
<CrossReferenceDialog />
<EquationEditor />
<TitlePageWizard />

<style>
  .app {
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
