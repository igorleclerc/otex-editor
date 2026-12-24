<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { tick } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { commandSearch } from '../state/command-search.svelte'
  import { ui } from '../state/ui.svelte'
  import { findCommands } from './find-commands'
  import { commands } from './menus'
  import Shortcut from './Shortcut.svelte'

  let text = $state('')
  let isOpen = $state(false)
  let active = $state(0)
  const found = $derived(findCommands(commands, text, t).filter(({ enabled }) => !enabled || enabled()))
  const isListOpen = $derived(isOpen && !!text.trim())

  function leave() {
    isOpen = false
    text = ''
    active = 0
  }

  async function choose({ action, onPage }: (typeof commands)[number]) {
    leave()
    commandSearch.field?.blur()
    if (onPage) ui.closePreview()
    await tick()
    action()
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowDown') active = (active + 1) % Math.max(1, found.length)
    else if (event.key === 'ArrowUp') active = (active + found.length - 1) % Math.max(1, found.length)
    else if (event.key === 'Enter') {
      if (isListOpen && found[active]) void choose(found[active])
    } else if (event.key === 'Escape') {
      leave()
      commandSearch.field?.blur()
      editor.focus()
    } else return
    event.preventDefault()
  }
</script>

<div class="search">
  <label>
    <Icon name="search" size={14} />
    <input
      role="combobox"
      aria-label={t('Rechercher une commande')}
      aria-expanded={isListOpen}
      aria-controls="command-list"
      aria-activedescendant={isListOpen && found.length ? `command-${active}` : undefined}
      placeholder={t('Rechercher une commande')}
      autocomplete="off"
      bind:this={commandSearch.field}
      bind:value={text}
      oninput={() => (active = 0)}
      onfocus={() => (isOpen = true)}
      onblur={leave}
      {onkeydown}
    />
    <span aria-hidden="true"><Shortcut keys="Ctrl+K" /></span>
  </label>
  {#if isListOpen}
    <!-- L'appui ne doit pas prendre le clavier au champ, qui fermerait la liste avant le clic. -->
    <div class="list" id="command-list" role="listbox" aria-label={t('Commandes')} tabindex="-1" onpointerdown={(event) => event.preventDefault()} onmousedown={(event) => event.preventDefault()}>
      {#each found as command, i (command.label)}
        <button
          type="button"
          role="option"
          id="command-{i}"
          tabindex="-1"
          aria-selected={i === active}
          onclick={() => choose(command)}
          onpointermove={() => (active = i)}
          {@attach (element) => {
            if (i === active) element.scrollIntoView({ block: 'nearest' })
          }}
        >
          {t(command.label)}
          <span>{t(command.menu)}</span>
          {#if command.shortcut}<i><Shortcut keys={command.shortcut} /></i>{/if}
        </button>
      {:else}
        <p>{t('Aucune commande ne porte ce nom.')}</p>
      {/each}
    </div>
  {/if}
</div>

<style>
  .search {
    position: relative;
  }
  label {
    display: flex;
    align-items: center;
    gap: 6px;
    width: min(440px, 40vw);
    height: var(--size-control);
    padding: 0 var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  label:focus-within {
    outline: 2px solid var(--accent);
    outline-offset: -1px;
  }
  input {
    flex: 1;
    min-width: 0;
    padding: 0;
    border: 0;
    outline: 0;
    background: none;
    color: var(--ink);
  }
  input::placeholder {
    color: var(--ink-muted);
    opacity: 1;
  }
  .list {
    position: absolute;
    z-index: 25;
    top: calc(100% + var(--space-2));
    left: 50%;
    width: 440px;
    max-height: 320px;
    margin-left: -220px;
    padding: var(--space-2) 0;
    overflow-y: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
  }
  button {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    height: 28px;
    padding: 0 var(--space-4);
    border-radius: 0;
    font: var(--ui-label);
    white-space: nowrap;
  }
  button[aria-selected='true'] {
    background: var(--accent-soft);
  }
  button span {
    color: var(--ink-muted);
  }
  i {
    margin-left: auto;
    font-style: normal;
  }
  p {
    margin: 0;
    padding: var(--space-3) var(--space-4);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
</style>
