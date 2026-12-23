<script lang="ts">
  import { language, t } from '../../i18n/index.svelte'
  import { hasPageNumbers, togglePageNumbers } from '../../editor/bands'
  import { setDocumentAttr, setDocumentAttrs } from '../../editor/commands'
  import { editor } from '../../editor/editor.svelte'
  import { FORMATS, MARGINS, ORIENTATIONS, type SheetSettings } from '../../editor/sheet'
  import { isTemplate, lookOf, templateOf, TEMPLATES, type TemplateId } from '../../editor/templates'
  import { fontByLabel, fontLabels, FONTS } from '../../editor/typography'
  import { bandsDialog } from '../../state/bands.svelte'
  import { session } from '../../state/document.svelte'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'

  const decimal = (text: string) => (language() === 'fr' ? text.replace('.', ',') : text)

  // La visite guidée a la même allure qu'un document vierge.
  const templates = (Object.keys(TEMPLATES) as TemplateId[]).filter((id) => id !== 'tour')
  /** Prend la police, la feuille et l'en-tête du modèle, sans toucher au texte. */
  const applyLook = (id: TemplateId) => editor.run(setDocumentAttrs({ ...lookOf(id), template: id }))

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
  <RibbonButton large label="Modèles" icon="layout-template" onclick={() => session.showHome('templates')} />
  <div class="col">
    <span class="caption">{t('Allure du document')}</span>
    <Select
      label="Allure du document"
      width="190px"
      options={templates.map((id) => templateOf(id).label)}
      bind:value={
        () => templateOf(isTemplate(editor.settings.template) ? editor.settings.template : 'blank').label,
        (label) => applyLook(templates.find((id) => templateOf(id).label === label) ?? 'blank')
      }
    />
  </div>
</RibbonGroup>

<RibbonGroup label="Page">
  <div class="col">
    {#each page as { name, label, choices } (name)}
      <div class="field">
        <span aria-hidden="true">{t(label)}</span>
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
      <span aria-hidden="true">{t('Police')}</span>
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
      <span aria-hidden="true">{t('Taille')}</span>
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
      <span aria-hidden="true">{t('Interligne')}</span>
      <Select
        label="Interligne du document"
        width="150px"
        options={['1', decimal('1.5'), '2']}
        bind:value={
          () => decimal(String(editor.settings.lineSpacing)),
          (value) => editor.run(setDocumentAttr('lineSpacing', Number(value.replace(',', '.'))))
        }
      />
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="En-têtes">
  <RibbonButton large label="En-tête et pied" icon="panel-top" onclick={bandsDialog.open} />
  <RibbonButton
    large
    label="Numéros de page"
    icon="hash"
    pressed={hasPageNumbers(editor.settings.bands)}
    onclick={() => editor.run(setDocumentAttr('bands', togglePageNumbers(editor.settings.bands)))}
  />
</RibbonGroup>

<style>
  .caption {
    padding: 4px 0 0 2px;
    font: var(--ui-label);
  }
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
