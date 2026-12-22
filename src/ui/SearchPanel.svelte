<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down'
  import ArrowUp from '@lucide/svelte/icons/arrow-up'
  import CaseSensitive from '@lucide/svelte/icons/case-sensitive'
  import WholeWord from '@lucide/svelte/icons/whole-word'
  import X from '@lucide/svelte/icons/x'
  import { editor } from '../editor/editor.svelte'
  import { searchPanel } from '../state/search.svelte'
  import IconButton from './IconButton.svelte'

  const icon = { size: 16, strokeWidth: 1.5 }
  const count = $derived(editor.matches.length)
  const status = $derived.by(() => {
    if (!searchPanel.text) return ''
    if (!count) return 'Aucun résultat'
    return editor.match < 0 ? `${count} résultat${count > 1 ? 's' : ''}` : `${editor.match + 1} sur ${count}`
  })

  /** Entrée passe au résultat suivant, Maj+Entrée au précédent. */
  function onkeydown(event: KeyboardEvent) {
    if (event.isComposing) return
    if (event.key === 'Escape') searchPanel.close()
    else if (event.key === 'Enter' && event.target instanceof HTMLInputElement) {
      if (event.target.name === 'replacement') searchPanel.replaceOne()
      else if (event.shiftKey) searchPanel.previous()
      else searchPanel.next()
    } else return
    event.preventDefault()
  }

  const toggle = (option: 'matchCase' | 'wholeWord') => () => {
    searchPanel[option] = !searchPanel[option]
    searchPanel.update()
  }
</script>

{#if searchPanel.isOpen}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="search" role="search" aria-label="Rechercher dans le document" {onkeydown}>
    <div class="line">
      <input
        type="text"
        aria-label="Rechercher"
        placeholder="Rechercher"
        spellcheck="false"
        bind:value={searchPanel.text}
        oninput={searchPanel.update}
        {@attach (element) => {
          if (searchPanel.opened) element.select()
          element.focus()
        }}
      />
      <span class={['status', { none: searchPanel.text && !count }]} role="status">{status}</span>
      <IconButton label="Respecter la casse" pressed={searchPanel.matchCase} onclick={toggle('matchCase')}>
        <CaseSensitive {...icon} />
      </IconButton>
      <IconButton label="Mot entier" pressed={searchPanel.wholeWord} onclick={toggle('wholeWord')}>
        <WholeWord {...icon} />
      </IconButton>
      <IconButton label="Résultat précédent (Maj+Entrée)" disabled={!count} onclick={searchPanel.previous}>
        <ArrowUp {...icon} />
      </IconButton>
      <IconButton label="Résultat suivant (Entrée)" disabled={!count} onclick={searchPanel.next}>
        <ArrowDown {...icon} />
      </IconButton>
      <IconButton label="Fermer la recherche (Échap)" onclick={searchPanel.close}><X {...icon} /></IconButton>
    </div>
    {#if searchPanel.replacing}
      <div class="line">
        <input
          type="text"
          name="replacement"
          aria-label="Remplacer par"
          placeholder="Remplacer par"
          spellcheck="false"
          bind:value={searchPanel.replacement}
        />
        <button type="button" disabled={!count} onclick={searchPanel.replaceOne}>Remplacer</button>
        <button type="button" disabled={!count} onclick={searchPanel.replaceAll}>Tout remplacer</button>
      </div>
    {/if}
  </div>
{/if}

<style>
  .search {
    position: absolute;
    top: var(--space-3);
    right: var(--space-6);
    z-index: 5;
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    width: 460px;
    padding: var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    font: var(--ui-label);
  }
  .line {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  input {
    flex: 1;
    min-width: 0;
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    user-select: text;
    -webkit-user-select: text;
  }
  .status {
    min-width: 82px;
    color: var(--ink-muted);
    text-align: center;
    white-space: nowrap;
  }
  .status.none {
    color: var(--danger-text);
  }
  .line > button {
    height: var(--size-control-lg);
    padding: 0 var(--space-4);
    border: 1px solid var(--line);
  }
  .line > button:hover:enabled {
    background: var(--bg-hover);
  }
  .line > button:disabled {
    opacity: 0.5;
  }
</style>
