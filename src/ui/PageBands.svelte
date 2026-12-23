<script lang="ts">
  import {
    BAND_SCALE,
    bandPlaces,
    fitTitle,
    isEmptyBand,
    RULE_DROP,
    slotShare,
    slotText,
    type BandValues,
    type ChapterStart,
  } from '../editor/bands'
  import type { PageName } from '../editor/page-names'
  import { editor } from '../editor/editor.svelte'
  import { FACES, layoutOf } from '../editor/page-layout'
  import { FONTS, PX_PER_PT } from '../editor/typography'

  const { page, chapters, name: pageName }: { page: number; chapters: ChapterStart[]; name: PageName } = $props()

  const layout = $derived(layoutOf(editor.document.attrs))
  const bands = $derived(layout?.bands.content ?? editor.settings.bands)
  const places = $derived(bandPlaces(editor.sheet, layout))
  const family = $derived(layout ? FACES[layout.face].css : FONTS[editor.settings.font].css)
  const size = $derived(layout?.bands.size ?? editor.settings.fontSize * BAND_SCALE * PX_PER_PT)
  const values = $derived<BandValues>({
    title: editor.title ?? '',
    chapter: chapters.findLast((chapter) => chapter.page <= page)?.title ?? '',
    page: pageName.label,
    pages: pageName.last,
  })
</script>

{#each ['header', 'footer'] as const as name (name)}
  {const band = $derived(bands[name])}
  {#if !isEmptyBand(band)}
    {const share = $derived(slotShare(band))}
    <div
      class={['band', name]}
      style:--place="{places[name]}px"
      style:--share="{share * 100}%"
      style:font-family={family}
      style:font-size="{size}px"
    >
      {#each band as slot, i (i)}
        {const text = $derived(slotText(slot, values, editor.language))}
        <span>{slot.show === 'title' || slot.show === 'chapter' ? fitTitle(text, share, editor.sheet.textWidth, size) : text}</span>
      {/each}
      {#if name === 'header' && bands.rule}<i style:--drop="{RULE_DROP}px"></i>{/if}
    </div>
  {/if}
{/each}

<style>
  .band {
    position: absolute;
    right: var(--page-right);
    left: var(--page-left);
    height: 1.4em;
    line-height: 1.4;
  }
  /* La ligne d'écriture est à 0,34 em du bas de la boîte. */
  .header {
    bottom: calc(100% - var(--page-top) + var(--place) - 0.34em);
  }
  .footer {
    bottom: calc(var(--page-bottom) - var(--place) - 0.34em);
  }
  span {
    position: absolute;
    left: 0;
    overflow: hidden;
    max-width: var(--share);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  span:nth-child(2) {
    left: 50%;
    transform: translateX(-50%);
  }
  span:nth-child(3) {
    right: 0;
    left: auto;
  }
  i {
    position: absolute;
    right: 0;
    bottom: calc(0.34em - var(--drop) - 1px);
    left: 0;
    height: 1px;
    background: var(--page-ink);
  }
</style>
