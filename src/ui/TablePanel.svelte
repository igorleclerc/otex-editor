<script lang="ts">
  import Down from '@lucide/svelte/icons/arrow-down-to-line'
  import Left from '@lucide/svelte/icons/arrow-left-to-line'
  import Right from '@lucide/svelte/icons/arrow-right-to-line'
  import Up from '@lucide/svelte/icons/arrow-up-to-line'
  import { setAlign } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import type { SideAlign, TableBorders } from '../editor/schema'
  import {
    addColumnAfter,
    addColumnBefore,
    addRowAfter,
    addRowBefore,
    deleteTable,
    removeColumns,
    removeRows,
    setTable,
  } from '../editor/table'
  import Select from './Select.svelte'

  const { table }: { table: NonNullable<typeof editor.table> } = $props()

  const borders: Record<TableBorders, string> = {
    rules: 'Filets horizontaux',
    grid: 'Quadrillage',
    none: 'Aucune',
  }
  const aligns: Record<SideAlign, string> = { left: 'À gauche', center: 'Centré', right: 'À droite' }

  const keyOf = <K extends string>(labels: Record<K, string>, label: string) =>
    (Object.keys(labels) as K[]).find((key) => labels[key] === label)!
  const icon = { size: 16, strokeWidth: 1.5, 'aria-hidden': true } as const
</script>

<h2>Tableau</h2>
<div class="field">
  Bordures
  <Select
    label="Bordures"
    large
    options={Object.values(borders)}
    bind:value={() => borders[table.borders], (label) => editor.run(setTable({ borders: keyOf(borders, label) }))}
  />
</div>
<label class="field">
  <span class="value">Largeur <span>{table.width} %</span></span>
  <input
    type="range"
    min="20"
    max="100"
    step="5"
    value={table.width}
    oninput={(event) => editor.run(setTable({ width: event.currentTarget.valueAsNumber }), false)}
  />
</label>
<label class="check">
  <input type="checkbox" bind:checked={() => table.header, (header) => editor.run(setTable({ header }))} />
  Première ligne en en-tête
</label>
<label class="check">
  <input type="checkbox" bind:checked={() => table.numbered, (numbered) => editor.run(setTable({ numbered }))} />
  Numéroter ce tableau
</label>
{#if table.cellAlign}
  <h2 class="part">Cellules</h2>
  <div class="field">
    Alignement
    <Select
      label="Alignement"
      large
      options={Object.values(aligns)}
      bind:value={() => aligns[table.cellAlign ?? 'left'], (label) => editor.run(setAlign(keyOf(aligns, label)))}
    />
  </div>
  <div class="field">
    Ajouter une ligne
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(addRowBefore)}><Up {...icon} />Au-dessus</button>
      <button type="button" class="action" onclick={() => editor.run(addRowAfter)}><Down {...icon} />En dessous</button>
    </div>
  </div>
  <div class="field">
    Ajouter une colonne
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(addColumnBefore)}><Left {...icon} />À gauche</button>
      <button type="button" class="action" onclick={() => editor.run(addColumnAfter)}><Right {...icon} />À droite</button>
    </div>
  </div>
  <div class="field">
    Supprimer
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(removeRows)}>La ligne</button>
      <button type="button" class="action" onclick={() => editor.run(removeColumns)}>La colonne</button>
    </div>
  </div>
{/if}
<button type="button" class="action" onclick={() => editor.run(deleteTable)}>Supprimer le tableau</button>
<p>Pour régler la largeur d'une colonne, faites glisser son bord dans la page.</p>

<style>
  .part {
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
  }
  .pair {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-2);
  }
  .pair button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
  }
</style>
