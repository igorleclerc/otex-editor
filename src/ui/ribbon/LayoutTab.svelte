<script lang="ts">
  import Columns from '@lucide/svelte/icons/columns-2'
  import Hash from '@lucide/svelte/icons/hash'
  import Languages from '@lucide/svelte/icons/languages'
  import LayoutTemplate from '@lucide/svelte/icons/layout-template'
  import PanelTop from '@lucide/svelte/icons/panel-top'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'

  const page = [
    { label: 'Format', options: ['A4', 'A5', 'Lettre US'] },
    { label: 'Marges', options: ['Normales', 'Étroites', 'Larges'] },
    { label: 'Orientation', options: ['Portrait', 'Paysage'] },
  ]
  const text = [
    { label: 'Police', options: ['Latin Modern', 'Times', 'Palatino'] },
    { label: 'Taille', options: ['12 pt', '11 pt', '10 pt'] },
    { label: 'Interligne', options: ['1,5', '1', '2'] },
  ]
</script>

{#snippet fields(items: typeof page, width: string)}
  <div class="col">
    {#each items as item (item.label)}
      <div class="field">
        <span aria-hidden="true">{item.label}</span>
        <Select label={item.label} {width} options={item.options} />
      </div>
    {/each}
  </div>
{/snippet}

<RibbonGroup label="Modèle">
  <RibbonButton large label="Modèle" icon={LayoutTemplate} />
  <div class="col">
    <Select label="Modèle du document" width="170px" options={['Rapport', 'Article', 'Mémoire ou thèse', 'Lettre']} />
    <RibbonButton label="Personnaliser" icon={SlidersHorizontal} />
  </div>
</RibbonGroup>

<RibbonGroup label="Page">{@render fields(page, '90px')}</RibbonGroup>

<RibbonGroup label="Texte">{@render fields(text, '110px')}</RibbonGroup>

<RibbonGroup label="En-têtes">
  <RibbonButton large label="En-tête et pied" icon={PanelTop} />
  <RibbonButton large label="Numéros de page" icon={Hash} />
</RibbonGroup>

<RibbonGroup label="Langue">
  <RibbonButton large label="Français" icon={Languages} />
  <RibbonButton label="Deux colonnes" icon={Columns} />
</RibbonGroup>

<style>
  .field {
    display: flex;
    align-items: center;
    gap: 6px;
    font: var(--ui-label);
  }
  .field > span {
    width: 64px;
    color: var(--ink-muted);
  }
</style>
