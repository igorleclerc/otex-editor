<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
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

<h2>{t('Tableau')}</h2>
<div class="field">
  {t('Bordures')}
  <Select
    label="Bordures"
    large
    options={Object.values(borders)}
    bind:value={() => borders[table.borders], (label) => editor.run(setTable({ borders: keyOf(borders, label) }))}
  />
</div>
<label class="field">
  <span class="value">{t('Largeur')} <span>{t('{value} %', { value: table.width })}</span></span>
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
  {t('Première ligne en en-tête')}
</label>
<label class="check">
  <input type="checkbox" bind:checked={() => table.numbered, (numbered) => editor.run(setTable({ numbered }))} />
  {t('Numéroter ce tableau')}
</label>
{#if table.cellAlign}
  <h2 class="part">{t('Cellules')}</h2>
  <div class="field">
    {t('Alignement')}
    <Select
      label="Alignement"
      large
      options={Object.values(aligns)}
      bind:value={() => aligns[table.cellAlign ?? 'left'], (label) => editor.run(setAlign(keyOf(aligns, label)))}
    />
  </div>
  <div class="field">
    {t('Ajouter une ligne')}
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(addRowBefore)}><Icon name="arrow-up-to-line" size={16} />{t('Au-dessus')}</button>
      <button type="button" class="action" onclick={() => editor.run(addRowAfter)}><Icon name="arrow-down-to-line" size={16} />{t('En dessous')}</button>
    </div>
  </div>
  <div class="field">
    {t('Ajouter une colonne')}
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(addColumnBefore)}><Icon name="arrow-left-to-line" size={16} />{t('À gauche')}</button>
      <button type="button" class="action" onclick={() => editor.run(addColumnAfter)}><Icon name="arrow-right-to-line" size={16} />{t('À droite')}</button>
    </div>
  </div>
  <div class="field">
    {t('Supprimer')}
    <div class="pair">
      <button type="button" class="action" onclick={() => editor.run(removeRows)}>{t('La ligne')}</button>
      <button type="button" class="action" onclick={() => editor.run(removeColumns)}>{t('La colonne')}</button>
    </div>
  </div>
{/if}
<button type="button" class="action" onclick={() => editor.run(deleteTable)}>{t('Supprimer le tableau')}</button>
<p>{t("Pour régler la largeur d'une colonne, faites glisser son bord dans la page.")}</p>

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
