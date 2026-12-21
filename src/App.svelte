<script lang="ts">
  import { isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { onMount } from 'svelte'
  import { dialog } from './state/dialog.svelte'
  import { session } from './state/document.svelte'
  import { ui } from './state/ui.svelte'
  import Dialog from './ui/Dialog.svelte'
  import MenuBar from './ui/MenuBar.svelte'
  import Outline from './ui/Outline.svelte'
  import PageView from './ui/PageView.svelte'
  import Ribbon from './ui/ribbon/Ribbon.svelte'
  import SidePanel from './ui/SidePanel.svelte'
  import StatusBar from './ui/StatusBar.svelte'
  import TitleBar from './ui/TitleBar.svelte'

  onMount(() => session.watchWindow())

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

<svelte:window {onkeydown} />

<div class="app">
  <TitleBar />
  <MenuBar />
  <Ribbon />
  <div class="body">
    {#if ui.outlineOpen}<Outline />{/if}
    <PageView />
    {#if ui.sidePanelOpen}<SidePanel />{/if}
  </div>
  {#if ui.statusBarOpen}<StatusBar />{/if}
</div>
<Dialog />

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
</style>
