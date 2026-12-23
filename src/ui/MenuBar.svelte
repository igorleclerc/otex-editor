<script lang="ts">
  import { tick } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { ui } from '../state/ui.svelte'
  import MenuPopup from './MenuPopup.svelte'
  import { menus, type MenuItem } from './menus'

  let open = $state<string | null>(null)
  let bar: HTMLElement

  /** Les flèches gauche et droite passent d'un menu à l'autre. */
  function onkeydown(event: KeyboardEvent) {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key]
    if (!open || !step) return
    event.preventDefault()
    const index = menus.findIndex(({ label }) => label === open)
    open = menus[(index + step + menus.length) % menus.length].label
  }

  async function choose({ action }: MenuItem, onPage = false) {
    open = null
    if (onPage && ui.previewOpen) {
      ui.closePreview()
      // La page reprend le clavier une fois l'aperçu retiré.
      await tick()
    }
    action()
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (open && !bar.contains(event.target as Node)) open = null
  }}
/>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav aria-label={t('Menus')} bind:this={bar} {onkeydown}>
  {#each menus as { label, items, onPage } (label)}
    <div class="menu">
      <button
        type="button"
        class="trigger"
        aria-haspopup="menu"
        aria-expanded={open === label}
        onclick={() => (open = open === label ? null : label)}
        onpointerenter={() => {
          if (open) open = label
        }}
      >
        {t(label)}
      </button>
      {#if open === label}
        <div class="place">
          <MenuPopup
            {label}
            {items}
            onchoose={(item) => choose(item, onPage)}
            onclose={() => {
              open = null
              editor.focus()
            }}
          />
        </div>
      {/if}
    </div>
  {/each}
</nav>

<style>
  nav {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-1);
    height: var(--size-menubar);
    padding: 0 var(--space-2);
    border-bottom: 1px solid var(--line);
  }
  .menu {
    position: relative;
  }
  .trigger {
    height: var(--size-control);
    padding: 0 6px;
  }
  .trigger:hover {
    background: var(--bg-hover);
  }
  .trigger[aria-expanded='true'] {
    background: var(--bg-pressed);
  }
  .place {
    position: absolute;
    z-index: 10;
    top: calc(100% + var(--space-1));
    left: 0;
  }
</style>
