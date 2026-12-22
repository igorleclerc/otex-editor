<script lang="ts">
  import { session } from '../state/document.svelte'
  import { pdf } from '../state/pdf.svelte'
  import { ui } from '../state/ui.svelte'

  type Item = { label: string; shortcut?: string; action: () => void } | 'separator'

  const menus: { label: string; items?: Item[] }[] = [
    {
      label: 'Fichier',
      items: [
        { label: 'Accueil', action: () => session.showHome() },
        { label: 'Nouveau', shortcut: 'Ctrl+N', action: session.create },
        { label: "Nouveau d'après un modèle…", action: () => session.showHome('templates') },
        { label: 'Ouvrir…', shortcut: 'Ctrl+O', action: session.open },
        'separator',
        { label: 'Enregistrer', shortcut: 'Ctrl+S', action: session.save },
        { label: 'Enregistrer sous…', shortcut: 'Ctrl+Maj+S', action: session.saveAs },
        { label: 'Aperçu PDF', action: ui.openPreview },
        { label: 'Exporter en PDF…', action: pdf.export },
        'separator',
        { label: 'Quitter', action: session.close },
      ],
    },
    { label: 'Édition' },
    { label: 'Affichage' },
    { label: 'Insertion' },
    { label: 'Format' },
    { label: 'Références' },
    { label: 'Outils' },
    { label: 'Aide' },
  ]

  let open = $state<string | null>(null)
  let bar: HTMLElement

  const itemsOf = () => [...bar.querySelectorAll<HTMLButtonElement>('[role=menuitem]')]

  function onkeydown(event: KeyboardEvent) {
    if (!open) return
    const items = itemsOf()
    const index = items.indexOf(document.activeElement as HTMLButtonElement)
    const target = {
      ArrowDown: items[(index + 1) % items.length],
      ArrowUp: items[(index <= 0 ? items.length : index) - 1],
      Home: items[0],
      End: items.at(-1),
    }[event.key]
    if (target) {
      event.preventDefault()
      target.focus()
    } else if (event.key === 'Escape') {
      event.preventDefault()
      const trigger = bar.querySelector<HTMLButtonElement>('[aria-expanded=true]')
      open = null
      trigger?.focus()
    }
  }

  function choose(action: () => void) {
    open = null
    action()
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (open && !bar.contains(event.target as Node)) open = null
  }}
/>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<nav aria-label="Menus" bind:this={bar} {onkeydown}>
  {#each menus as menu (menu.label)}
    <div class="menu">
      <button
        type="button"
        class="trigger"
        aria-haspopup={menu.items ? 'menu' : undefined}
        aria-expanded={menu.items ? open === menu.label : undefined}
        onclick={() => (open = open === menu.label || !menu.items ? null : menu.label)}
        onpointerenter={() => {
          if (open && menu.items) open = menu.label
        }}
      >
        {menu.label}
      </button>
      {#if menu.items && open === menu.label}
        <div class="popup" role="menu" aria-label={menu.label}>
          {#each menu.items as item, i (i)}
            {#if item === 'separator'}
              <div class="separator" role="separator"></div>
            {:else}
              <button type="button" role="menuitem" onclick={() => choose(item.action)}>
                {item.label}
                <span class="shortcut">{item.shortcut}</span>
              </button>
            {/if}
          {/each}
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
  .popup {
    position: absolute;
    z-index: 10;
    top: calc(100% + var(--space-1));
    left: 0;
    width: 260px;
    padding: var(--space-2) 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
  }
  [role='menuitem'] {
    display: flex;
    align-items: center;
    justify-content: space-between;
    width: 100%;
    height: 26px;
    padding: 0 var(--space-4);
    border-radius: 0;
    font: var(--ui-label);
  }
  [role='menuitem']:hover,
  [role='menuitem']:focus-visible {
    outline: none;
    background: var(--accent-soft);
  }
  .shortcut {
    color: var(--ink-muted);
  }
  .separator {
    height: 1px;
    margin: var(--space-2) 0;
    background: var(--line);
  }
</style>
