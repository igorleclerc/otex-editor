<script lang="ts">
  import Hash from '@lucide/svelte/icons/hash'
  import LayoutTemplate from '@lucide/svelte/icons/layout-template'
  import PanelTop from '@lucide/svelte/icons/panel-top'
  import SlidersHorizontal from '@lucide/svelte/icons/sliders-horizontal'
  import { hasPageNumbers, togglePageNumbers } from '../../editor/bands'
  import { setDocumentAttr } from '../../editor/commands'
  import { editor } from '../../editor/editor.svelte'
  import { FORMATS, MARGINS, ORIENTATIONS, type SheetSettings } from '../../editor/sheet'
  import { fontByLabel, fontLabels, FONTS } from '../../editor/typography'
  import { bandsDialog } from '../../state/bands.svelte'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'

  const labelsOf = <K extends string>(choices: Record<K, { label: string }>) =>
    Object.fromEntries(Object.entries<{ label: string }>(choices).map(([key, { label }]) => [key, label]))
  const page: { name: keyof SheetSettings; label: string; choices: Record<string, string> }[] = [
    { name: 'format', label: 'Format', choices: labelsOf(FORMATS) },
    { name: 'margins', label: 'Marges', choices: labelsOf(MARGINS) },
    { name: 'orientation', label: 'Orientation', choices: ORIENTATIONS },
  ]

  function setSheet(name: keyof SheetSettings, choices: Record<string, string>, label: string) {
    const value = Object.keys(choices).find((key) => choices[key] === label)
    editor.run(setDocumentAttr('sheet', { ...editor.settings.sheet, [name]: value } as SheetSettings))
  }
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
    {#each page as { name, label, choices } (name)}
      <div class="field">
        <span aria-hidden="true">{label}</span>
        <Select
          {label}
          width="90px"
          options={Object.values(choices)}
          bind:value={() => choices[editor.settings.sheet[name]], (chosen) => setSheet(name, choices, chosen)}
        />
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
  <RibbonButton large label="En-tête et pied" icon={PanelTop} onclick={bandsDialog.open} />
  <RibbonButton
    large
    label="Numéros de page"
    icon={Hash}
    pressed={hasPageNumbers(editor.settings.bands)}
    onclick={() => editor.run(setDocumentAttr('bands', togglePageNumbers(editor.settings.bands)))}
  />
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
