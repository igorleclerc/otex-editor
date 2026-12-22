<script lang="ts">
  import { isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import Minus from '@lucide/svelte/icons/minus'
  import Redo from '@lucide/svelte/icons/redo-2'
  import Save from '@lucide/svelte/icons/save'
  import Search from '@lucide/svelte/icons/search'
  import Square from '@lucide/svelte/icons/square'
  import Undo from '@lucide/svelte/icons/undo-2'
  import X from '@lucide/svelte/icons/x'
  import { editor } from '../editor/editor.svelte'
  import { session } from '../state/document.svelte'
  import { ui } from '../state/ui.svelte'
  import IconButton from './IconButton.svelte'

  const isMac = navigator.userAgent.includes('Mac OS')
  // Hors de Tauri (aperçu dans un navigateur), il n'y a pas de fenêtre à piloter.
  const win = isTauri() ? getCurrentWindow() : null
</script>

<header class={{ mac: isMac }} data-tauri-drag-region>
  <div class="left" data-tauri-drag-region>
    <button type="button" class="logo" aria-label="Accueil" title="Accueil" disabled={ui.homeOpen} onclick={() => session.showHome()}>OT</button>
    {#if !ui.homeOpen}
      <IconButton label="Enregistrer (Ctrl+S)" onclick={session.save}><Save size={16} strokeWidth={1.5} /></IconButton>
      <IconButton label="Annuler (Ctrl+Z)" disabled={!editor.canUndo} onclick={editor.undo}><Undo size={16} strokeWidth={1.5} /></IconButton>
      <IconButton label="Rétablir (Ctrl+Y)" disabled={!editor.canRedo} onclick={editor.redo}><Redo size={16} strokeWidth={1.5} /></IconButton>
    {/if}
  </div>
  <div class="title" data-tauri-drag-region>{session.title}</div>
  {#if !ui.homeOpen}
    <label class="search">
      <Search size={14} strokeWidth={1.5} aria-hidden="true" />
      <input aria-label="Rechercher une commande" placeholder="Rechercher une commande" />
      <span aria-hidden="true">Ctrl+K</span>
    </label>
  {/if}
  <div class="right" data-tauri-drag-region>
    {#if !isMac}
      <button type="button" aria-label="Réduire" onclick={() => win?.minimize()}>
        <Minus size={14} strokeWidth={1.5} />
      </button>
      <button type="button" aria-label="Agrandir" onclick={() => win?.toggleMaximize()}>
        <Square size={12} strokeWidth={1.5} />
      </button>
      <button type="button" class="close" aria-label="Fermer" onclick={() => win?.close()}>
        <X size={14} strokeWidth={1.5} />
      </button>
    {/if}
  </div>
</header>

<style>
  header {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    height: 32px;
    padding-left: var(--space-3);
  }
  /* Place des trois boutons natifs de macOS. */
  header.mac {
    padding-left: 78px;
  }
  .left,
  .right {
    display: flex;
    flex: 1;
    align-items: center;
    height: 100%;
  }
  .left {
    gap: var(--space-2);
  }
  .right {
    justify-content: flex-end;
  }
  .logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    margin-right: var(--space-2);
    border-radius: var(--radius-md);
    background: var(--ink);
    color: var(--bg-chrome);
    font: 600 10px/1 var(--sans);
  }
  .title {
    overflow: hidden;
    color: var(--ink-muted);
    font: var(--ui-label);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .search {
    display: flex;
    align-items: center;
    gap: 6px;
    width: 300px;
    height: var(--size-control);
    padding: 0 var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .search:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
  }
  .search input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
  }
  .search input::placeholder {
    color: var(--ink-muted);
    opacity: 1;
  }
  .right button {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 44px;
    height: 100%;
    border-radius: 0;
    color: var(--ink-muted);
  }
  .right button:hover {
    background: var(--bg-hover);
    color: var(--ink);
  }
  .right .close:hover {
    background: #c42b1c;
    color: #ffffff;
  }
</style>
