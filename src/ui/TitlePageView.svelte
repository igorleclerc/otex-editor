<script lang="ts">
  import type { Language } from '../i18n/translate'
  import type { Sheet } from '../editor/sheet'
  import { composeTitlePage, isCentered, LABEL_WIDTH, LINE_HEIGHT, titleScale, type Item, type TitlePage } from '../editor/title-page'
  import { FONTS, PX_PER_PT, type FontId } from '../editor/typography'

  interface Props {
    page: TitlePage
    font: FontId
    language: Language
    /** Montre un exemple à la place de chaque champ vide. */
    samples?: boolean
    sheet: Sheet
    /** Largeur affichée, en pixels. */
    width?: number
  }
  const { page, font, language, samples = false, sheet, width = sheet.width }: Props = $props()

  /** La page est composée à l'échelle 1, puis réduite. */
  const reduction = $derived(titleScale(sheet))
  const scale = $derived((width / sheet.width) * reduction)
  const margin = $derived(sheet.margin / reduction)
</script>

{#snippet list(items: Item[])}
  {#each items as item, i (i)}
    {#if item.type === 'text'}
      <div
        class={[item.ink, { bold: item.bold, italic: item.italic, justify: item.justify, sample: item.sample && !item.ink }]}
        style:font-size="{item.size * PX_PER_PT}px"
      >
        {item.text}
      </div>
    {:else if item.type === 'space'}
      <div style:height="{item.height}px"></div>
    {:else if item.type === 'fill'}
      <div style:flex="{item.share} 0 0px"></div>
    {:else if item.type === 'rule'}
      <div class="rule" style:width="{item.width}%" style:height="{item.thickness}px"></div>
    {:else if item.type === 'row'}
      <div class="row" style:font-size="{item.size * PX_PER_PT}px" style:grid-template-columns="{LABEL_WIDTH}% 1fr">
        <span class="bold">{item.label}</span>
        <span class={{ sample: item.sample }}>{item.value}</span>
      </div>
    {:else if item.type === 'band'}
      <div class="band">{@render list(item.items)}</div>
    {:else if item.type === 'strip'}
      <div class="strip" style:width="{item.width}px"></div>
    {:else}
      <div class={['logos', { alone: item.logos.length === 1 }]} style:height="{item.height}px">
        {#each item.logos as logo, j (j)}
          <img src={logo.src} alt="" style:width="{logo.width}px" style:height="{logo.height}px" />
        {/each}
      </div>
    {/if}
  {/each}
{/snippet}

<div class="frame" style:width="{width}px" style:height="{(sheet.height * width) / sheet.width}px">
  <div
    class={['page', { centered: isCentered(page) }]}
    style:width="{sheet.width / reduction}px"
    style:height="{sheet.height / reduction}px"
    style:--margin="{margin}px"
    style:--color="#{page.color}"
    style:font-family={FONTS[font].css}
    style:line-height={LINE_HEIGHT}
    style:transform="scale({scale})"
  >
    {@render list(composeTitlePage(page, margin, language, samples))}
  </div>
</div>

<style>
  .frame {
    overflow: hidden;
    background: var(--page);
  }
  .page {
    position: relative;
    display: flex;
    flex-direction: column;
    padding: var(--margin);
    color: var(--page-ink);
    text-align: left;
    overflow-wrap: break-word;
    transform-origin: 0 0;
  }
  .page > :global(*) {
    flex: none;
  }
  .centered {
    text-align: center;
  }
  .centered .rule {
    align-self: center;
  }
  .bold {
    font-weight: bold;
  }
  .italic {
    font-style: italic;
  }
  .justify {
    text-align: justify;
  }
  .sample {
    color: #5c5c5c;
  }
  .accent {
    color: var(--color);
  }
  .white {
    color: #fff;
  }
  .rule,
  .band,
  .strip {
    background: var(--color);
  }
  .row {
    display: grid;
  }
  .band {
    margin: calc(-1 * var(--margin)) calc(-1 * var(--margin)) 0;
    padding: 0 var(--margin);
  }
  .strip {
    position: absolute;
    top: 0;
    bottom: 0;
    left: 0;
  }
  .logos {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .centered .logos.alone {
    justify-content: center;
  }
</style>
