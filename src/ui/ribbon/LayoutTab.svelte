<script lang="ts">
  import Columns from '@lucide/svelte/icons/columns-2'
  import Hash from '@lucide/svelte/icons/hash'
  import Languages from '@lucide/svelte/icons/languages'
  import LayoutTemplate from '@lucide/svelte/icons/layout-template'
  import PanelTop from '@lucide/svelte/icons/panel-top'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import { setDocumentAttr } from '../../editor/commands'
  import { editor } from '../../editor/editor.svelte'
  import { fontByLabel, fontLabels, FONTS } from '../../editor/typography'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'

  const page = [
    { label: 'Format', options: ['A4', 'A5', 'Lettre US'] },
    { label: 'Marges', options: ['Normales', 'Étroites', 'Larges'] },
    { label: 'Orientation', options: ['Portrait', 'Paysage'] },
  ]
</script>

<RibbonGroup label="Modèle">
  <RibbonButton large label="Modèle" icon={LayoutTemplate} />
  <div class="col">
    <Select label="Modèle du document" width="170px" options={['Rapport', 'Article', 'Mémoire ou thèse', 'Lettre']} />
    <RibbonButton label="Personnaliser" icon={SlidersHorizontal} />
  </div>
</RibbonGroup>

<RibbonGroup label="Page">
  <div class="col">
    {#each page as item (item.label)}
      <div class="field">
        <span aria-hidden="true">{item.label}</span>
        <Select label={item.label} width="90px" options={item.options} />
      </div>
    {/each}
  </div>
</RibbonGroup>

<RibbonGroup label="Texte">
  <div class="col">
    <div class="field">
      <span aria-hidden="true">Police</span>
      <Select
        label="Police du document"
        width="150px"
        options={fontLabels}
        bind:value={
          () => FONTS[editor.settings.font].label, (label) => editor.run(setDocumentAttr('font', fontByLabel(label)))
        }
      />
    </div>
    <div class="field">
      <span aria-hidden="true">Taille</span>
      <Select
        label="Taille du document"
        width="150px"
        options={['10 pt', '11 pt', '12 pt']}
        bind:value={
          () => `${editor.settings.fontSize} pt`, (size) => editor.run(setDocumentAttr('fontSize', parseInt(size)))
        }
      />
    </div>
    <div class="field">
      <span aria-hidden="true">Interligne</span>
      <Select
        label="Interligne du document"
        width="150px"
        options={['1', '1,5', '2']}
        bind:value={
          () => String(editor.settings.lineSpacing).replace('.', ','),
          (value) => editor.run(setDocumentAttr('lineSpacing', Number(value.replace(',', '.'))))
        }
      />
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="En-têtes">
  <RibbonButton large label="En-tête et pied" icon={PanelTop} />
  <RibbonButton
    large
    label="Numéros de page"
    icon={Hash}
    pressed={editor.settings.pageNumbers}
    onclick={() => editor.run(setDocumentAttr('pageNumbers', !editor.settings.pageNumbers))}
  />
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
