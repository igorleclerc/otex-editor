<script lang="ts">
  import { language, t } from '../../i18n/index.svelte'
  import Icon from '../icons/Icon.svelte'
  import { DOMSerializer } from 'prosemirror-model'
  import { schema } from '../../editor/schema'
  import { sheetOf } from '../../editor/sheet'
  import { createDocument, templateOf, type TemplateId } from '../../editor/templates'
  import { FONTS, lineHeightOf, PX_PER_PT } from '../../editor/typography'
  import TitlePageView from '../TitlePageView.svelte'

  const { id, onclick }: { id: TemplateId; onclick: () => void } = $props()

  const HEIGHT = 200
  const template = $derived(templateOf(id))
  const doc = $derived(createDocument(id, language()))
  const { font, fontSize, lineSpacing, titlePage } = $derived(doc.attrs)
  const sheet = $derived(sheetOf(doc.attrs))
  const scale = $derived(HEIGHT / sheet.height)

  const draw = (element: HTMLElement) =>
    element.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(doc.content))
</script>

<button type="button" class="card" {onclick}>
  <span class="place" aria-hidden="true">
    <span class="sheet" style:width="{sheet.width * scale}px" style:height="{HEIGHT}px">
      {#if id === 'blank'}
        <Icon name="plus" size={28} strokeWidth={1.3} />
      {:else if titlePage}
        <TitlePageView page={titlePage} {font} {sheet} language={language()} samples width={sheet.width * scale} />
      {:else}
        <span
          class="page"
          inert
          style:width="{sheet.width}px"
          style:height="{sheet.height}px"
          style:padding="{sheet.margin}px"
          style:font="{fontSize * PX_PER_PT}px/{lineHeightOf(lineSpacing)} {FONTS[font as keyof typeof FONTS].css}"
          style:transform="scale({scale})"
          {@attach draw}
        ></span>
      {/if}
    </span>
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
  .sheet {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    background: var(--page);
    box-shadow: var(--shadow-page);
    color: #5c5c5c;
  }
  .page {
    flex: none;
    align-self: flex-start;
    overflow: hidden;
    color: var(--page-ink);
    transform-origin: 0 0;
  }
  .label {
    font: var(--ui-heading);
  }
  .description {
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  /* La page réduite reste à gauche de son cadre, que la mise à l'échelle ne rétrécit pas. */
  .sheet:has(.page) {
    display: block;
  }
  .sheet .page {
    display: block;
  }
  .page :global {
    p {
      margin: 0 0 12px;
    }
    h1 {
      margin: 0 0 24px;
      font-size: 1.467em;
      line-height: 1.35;
    }
    h2 {
      margin: 20px 0 8px;
      font-size: 1.133em;
    }
    ul,
    ol {
      margin: 0 0 12px;
      padding-left: 28px;
    }
    blockquote {
      margin: 0 0 12px;
      padding: 0 32px;
    }
    table {
      width: 100%;
      border-block: 2px solid;
      border-collapse: collapse;
    }
    tr:first-child td {
      border-bottom: 1px solid;
      font-weight: bold;
    }
    td {
      height: 32px;
      padding: 4px 8px;
    }
  }
</style>
