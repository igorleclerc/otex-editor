<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { isTauri } from '@tauri-apps/api/core'
  import { getCurrentWindow } from '@tauri-apps/api/window'
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { session } from '../state/document.svelte'
  import { ui } from '../state/ui.svelte'
  import CommandSearch from './CommandSearch.svelte'
  import IconButton from './IconButton.svelte'
  import { isMac } from './platform'

  // Hors de Tauri (aperçu dans un navigateur), il n'y a pas de fenêtre à piloter.
  const win = isTauri() ? getCurrentWindow() : null
</script>

<header class={{ mac: isMac }} data-tauri-drag-region>
  <div class="left" data-tauri-drag-region>
    <button type="button" class="logo" aria-label={t('Accueil')} title={t('Accueil')} disabled={ui.homeOpen} onclick={() => session.showHome()}>OT</button>
    {#if !ui.homeOpen}
      <IconButton label="Enregistrer (Ctrl+S)" onclick={session.save}><Icon name="save" size={16} /></IconButton>
      <IconButton label="Annuler (Ctrl+Z)" disabled={!editor.canUndo} onclick={editor.undo}><Icon name="undo-2" size={16} /></IconButton>
      <IconButton label="Rétablir (Ctrl+Y)" disabled={!editor.canRedo} onclick={editor.redo}><Icon name="redo-2" size={16} /></IconButton>
    {/if}
  </div>
  <!-- Le nom du fichier est dans la barre d'état. Il revient ici quand elle est masquée. -->
  {#if ui.homeOpen || !ui.statusBarOpen}
    <div class="title" data-tauri-drag-region>{session.title}</div>
  {/if}
  {#if !ui.homeOpen}
    <CommandSearch />
  {/if}
  <div class="right" data-tauri-drag-region>
    {#if !isMac}
      <button type="button" aria-label={t('Réduire')} onclick={() => win?.minimize()}>
        <Icon name="minus" size={14} />
      </button>
      <button type="button" aria-label={t('Agrandir')} onclick={() => win?.toggleMaximize()}>
        <Icon name="square" size={12} />
      </button>
      <button type="button" class="close" aria-label={t('Fermer')} onclick={() => win?.close()}>
        <Icon name="x" size={14} />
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
