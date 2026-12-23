<script lang="ts">
  import { t } from '../../i18n/index.svelte'
  import { editor } from '../../editor/editor.svelte'
  import { insertTable } from '../../editor/table'
  import RibbonButton from './RibbonButton.svelte'

  const ROWS = 8
  const COLUMNS = 8

  let place: HTMLElement
  let popup: HTMLElement
  let rows = $state(3)
  let columns = $state(3)

  function open() {
    const { left, bottom } = place.getBoundingClientRect()
    popup.style.left = `${left}px`
    popup.style.top = `${bottom + 2}px`
    rows = 3
    columns = 3
    popup.showPopover()
    popup.focus()
  }

  function insert() {
    popup.hidePopover()
    editor.run(insertTable(rows, columns))
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === 'ArrowRight') columns = Math.min(COLUMNS, columns + 1)
    else if (event.key === 'ArrowLeft') columns = Math.max(1, columns - 1)
    else if (event.key === 'ArrowDown') rows = Math.min(ROWS, rows + 1)
    else if (event.key === 'ArrowUp') rows = Math.max(1, rows - 1)
    else if (event.key === 'Enter') insert()
    else return
    event.preventDefault()
  }
</script>

<div bind:this={place}>
  <RibbonButton large label="Tableau" icon="table" onclick={open} />
</div>

<div bind:this={popup} popover="auto" role="dialog" aria-label={t('Taille du tableau')} tabindex="-1" {onkeydown}>
  <p aria-live="polite">{t('{rows} {rows|ligne|lignes} × {columns} {columns|colonne|colonnes}', { rows, columns })}</p>
  <!-- Le clavier passe par les flèches et Entrée, sur le panneau entier. -->
  <div class="grid" style:grid-template-columns="repeat({COLUMNS}, 20px)">
    {#each { length: ROWS }, i (i)}
      {#each { length: COLUMNS }, j (j)}
        <button
          type="button"
          tabindex="-1"
          aria-label="{i + 1} × {j + 1}"
          class={{ on: i < rows && j < columns }}
          onpointerenter={() => {
            rows = i + 1
            columns = j + 1
          }}
          onclick={insert}
        ></button>
      {/each}
    {/each}
  </div>
</div>

<style>
  [popover] {
    position: fixed;
    margin: 0;
    padding: var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    outline: none;
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
    font: var(--ui-label);
  }
  p {
    margin: 0 0 var(--space-3);
  }
  .grid {
    display: grid;
    gap: 2px;
  }
  .grid button {
    width: 20px;
    height: 20px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-sm);
    background: var(--bg-raised);
  }
  .grid button.on {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
</style>
