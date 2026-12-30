<script lang="ts">
  import { language, t } from '../../i18n/index.svelte'
  import Icon from '../icons/Icon.svelte'
  import { sheetOf } from '../../editor/sheet'
  import { createDocument, templateOf, type TemplateId } from '../../editor/templates'
  import SheetPreview from '../SheetPreview.svelte'

  const { id, onclick }: { id: TemplateId; onclick: () => void } = $props()

  const HEIGHT = 200
  const template = $derived(templateOf(id))
  const doc = $derived(createDocument(id, language()))
  const sheet = $derived(sheetOf(doc.attrs))
</script>

<button type="button" class="card" {onclick}>
  <span class="place" aria-hidden="true">
    {#if id === 'blank'}
      <span class="blank" style:width="{(sheet.width / sheet.height) * HEIGHT}px" style:height="{HEIGHT}px">
        <Icon name="plus" size={28} strokeWidth={1.3} />
      </span>
    {:else}
      <SheetPreview {doc} height={HEIGHT} isTitlePage={!!doc.attrs.titlePage} />
    {/if}
  </span>
  <span class="label">{t(template.label)}</span>
  <span class="description">{t(template.description)}</span>
</button>

<style>
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
    min-width: 0;
    text-align: left;
  }
  .place {
    display: flex;
    justify-content: center;
    margin-bottom: var(--space-3);
    padding: var(--space-4) 0;
    border: 1px solid transparent;
    border-radius: var(--radius-lg);
    background: var(--bg-hover);
  }
  .card:hover .place {
    border-color: var(--line-strong);
  }
  .blank {
    display: flex;
    align-items: center;
    justify-content: center;
    background: var(--page);
    box-shadow: var(--shadow-page);
    color: #5c5c5c;
  }
  .label {
    font: var(--ui-heading);
  }
  .description {
    color: var(--ink-muted);
    font: var(--ui-label);
  }
</style>
