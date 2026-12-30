<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import Icon from './icons/Icon.svelte'
  import type { MenuEntry, MenuItem } from './menus'
  import Shortcut from './Shortcut.svelte'

  interface Props {
    label: string
    items: MenuEntry[]
    onchoose: (item: MenuItem) => void
    /** Échap, ou le clavier parti ailleurs. */
    onclose: () => void
  }
  const { label, items, onchoose, onclose }: Props = $props()

  function onkeydown(event: KeyboardEvent & { currentTarget: HTMLElement }) {
    const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>('button:enabled')]
    const index = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const target = {
      ArrowDown: buttons[(index + 1) % buttons.length],
      ArrowUp: buttons[(index <= 0 ? buttons.length : index) - 1],
      Home: buttons[0],
      End: buttons.at(-1),
    }[event.key]
    if (target) target.focus()
    else if (event.key === 'Escape') onclose()
    else return
    event.preventDefault()
  }
</script>

<div class="popup" role="menu" aria-label={t(label)} tabindex="-1" {onkeydown} {@attach (element) => element.focus()}>
  {#each items as item, i (i)}
    {#if item === 'separator'}
      <div class="separator" role="separator"></div>
    {:else}
      {const checked = $derived(item.checked?.())}
      <button
        type="button"
        role={item.checked ? 'menuitemcheckbox' : 'menuitem'}
        aria-checked={checked}
        disabled={item.enabled && !item.enabled()}
        onclick={() => onchoose(item)}
      >
        <span class="check">{#if checked}<Icon name="check" size={14} />{/if}</span>
        {#if item.isWord}<strong>{item.label}</strong>{:else}{t(item.label)}{/if}
        {#if item.shortcut}<span class="shortcut"><Shortcut keys={item.shortcut} /></span>{/if}
      </button>
    {/if}
  {/each}
</div>

<style>
  .popup {
    width: var(--menu-width, 290px);
    padding: var(--space-2) 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    outline: none;
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
  }
  button {
    display: flex;
    align-items: center;
    width: 100%;
    height: 25px;
    padding: 0 var(--space-4) 0 var(--space-3);
    border-radius: 0;
    font: var(--ui-label);
    white-space: nowrap;
  }
  button:hover:enabled,
  button:focus-visible {
    outline: none;
    background: var(--accent-soft);
  }
  button:disabled {
    opacity: 0.45;
  }
  .check {
    display: flex;
    flex: none;
    width: 20px;
  }
  .shortcut {
    margin-left: auto;
  }
  .separator {
    height: 1px;
    margin: var(--space-2) 0;
    background: var(--line);
  }
</style>
