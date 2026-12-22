<script lang="ts">
  import { PAGE } from '../editor/pagination'
  import { composeTitlePage, isCentered, LINE_HEIGHT, type TitlePage } from '../editor/title-page'
  import { FONTS, PX_PER_PT, type FontId } from '../editor/typography'

  interface Props {
    page: TitlePage
    font: FontId
    /** Montre un exemple à la place de chaque champ vide. */
    samples?: boolean
    /** Largeur affichée, en pixels. */
    width?: number
  }
  const { page, font, samples = false, width = PAGE.width }: Props = $props()

  const scale = $derived(width / PAGE.width)
</script>

<div class="frame" style:width="{width}px" style:height="{PAGE.height * scale}px">
  <div
    class={['page', { centered: isCentered(page) }]}
    style:width="{PAGE.width}px"
    style:height="{PAGE.height}px"
    style:padding="{PAGE.margin}px"
    style:font-family={FONTS[font].css}
    style:line-height={LINE_HEIGHT}
    style:transform="scale({scale})"
  >
    {#each composeTitlePage(page, samples) as item, i (i)}
      {#if item.type === 'text'}
        <div
          class={{ bold: item.bold, italic: item.italic, sample: item.sample }}
          style:font-size="{item.size * PX_PER_PT}px"
        >
          {item.text}
        </div>
      {:else if item.type === 'space'}
        <div class="space" style:height="{item.height}px"></div>
      {:else if item.type === 'fill'}
        <div style:flex="{item.share} 0 0px"></div>
      {:else if item.type === 'rule'}
        <div class="rule" style:width="{item.width}%" style:height="{item.thickness}px"></div>
      {:else}
        <div class={['logos', { alone: item.logos.length === 1 }]} style:height="{item.height}px">
          {#each item.logos as logo, j (j)}
            <img src={logo.src} alt="" style:width="{logo.width}px" style:height="{logo.height}px" />
          {/each}
        </div>
      {/if}
    {/each}
  </div>
</div>

<style>
  .frame {
    overflow: hidden;
    background: var(--page);
  }
  .page {
    display: flex;
    flex-direction: column;
    color: var(--page-ink);
    text-align: left;
    white-space: pre-wrap;
    overflow-wrap: break-word;
    transform-origin: 0 0;
  }
  .page > :global(*) {
    flex: none;
  }
  .centered {
    align-items: stretch;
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
  .sample {
    color: #5c5c5c;
  }
  .rule {
    background: currentColor;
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
