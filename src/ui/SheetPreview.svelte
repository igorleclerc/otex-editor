<script lang="ts">
  import { DOMSerializer, type Node } from 'prosemirror-model'
  import type { Language } from '../i18n/translate'
  import { mathMarkup } from '../editor/math-markup'
  import { schema } from '../editor/schema'
  import { sheetOf } from '../editor/sheet'
  import { FONTS, lineHeightOf, PX_PER_PT, type FontId } from '../editor/typography'
  import TitlePageView from './TitlePageView.svelte'

  interface Props {
    doc: Node
    /** La plus grande hauteur, en pixels. */
    height: number
    /** La largeur à ne pas dépasser, pour une page en largeur. */
    maxWidth?: number
    /** Montre la page de garde au lieu du texte. */
    isTitlePage?: boolean
  }
  const { doc, height, maxWidth = Infinity, isTitlePage = false }: Props = $props()

  const sheet = $derived(sheetOf(doc.attrs))
  const scale = $derived(Math.min(height / sheet.height, maxWidth / sheet.width))

  function draw(element: HTMLElement) {
    element.replaceChildren(DOMSerializer.fromSchema(schema).serializeFragment(doc.content))
    // L'équation a été vérifiée à l'ouverture du document, et ce dessin ne contient que des lettres et des traits.
    for (const equation of element.querySelectorAll<HTMLElement>('[data-latex]')) equation.innerHTML = mathMarkup(equation.dataset.latex!)
  }
</script>

<span class="sheet" style:width="{sheet.width * scale}px" style:height="{sheet.height * scale}px">
  {#if isTitlePage}
    <TitlePageView
      page={doc.attrs.titlePage}
      font={doc.attrs.font as FontId}
      {sheet}
      language={doc.attrs.language as Language}
      samples={!doc.attrs.titlePage.fields.title}
      width={sheet.width * scale}
    />
  {:else}
    <span
      class="page"
      inert
      style:width="{sheet.width}px"
      style:height="{sheet.height}px"
      style:padding="{sheet.margin}px"
      style:font="{doc.attrs.fontSize * PX_PER_PT}px/{lineHeightOf(doc.attrs.lineSpacing)} {FONTS[doc.attrs.font as FontId].css}"
      style:transform="scale({scale})"
      {@attach draw}
    ></span>
  {/if}
</span>

<style>
  .sheet {
    display: block;
    flex: none;
    overflow: hidden;
    background: var(--page);
    box-shadow: var(--shadow-page);
  }
  /* La page réduite reste à gauche de son cadre, que la mise à l'échelle ne rétrécit pas. */
  .page {
    display: block;
    overflow: hidden;
    color: var(--page-ink);
    text-align: left;
    transform-origin: 0 0;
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
    h3 {
      margin: 16px 0 8px;
      font-size: 1em;
    }
    /* Une ligne vide garde sa place. */
    p:empty {
      min-height: 1lh;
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
    figure {
      margin: 12px 0;
      text-align: center;
    }
    img {
      width: calc(var(--share, 1) * 100%);
      height: auto;
    }
    .figure-row {
      display: flex;
      gap: 16px;
    }
    .figure-row figure {
      flex: 1;
    }
    div[data-latex] {
      margin: 12px 0;
      text-align: center;
    }
    span[data-footnote],
    .page-break {
      display: none;
    }
    /* Un schéma ou une commande que cette vignette ne dessine pas. */
    pre {
      height: 6lh;
      margin: 12px 0;
      background: #e4e4e4;
      color: transparent;
    }
    code {
      font: inherit;
    }
  }
</style>
