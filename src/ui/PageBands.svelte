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
  import { editor } from '../editor/editor.svelte'
  import { FONTS, PX_PER_PT } from '../editor/typography'

  const { page, chapters }: { page: number; chapters: ChapterStart[] } = $props()

  const bands = $derived(editor.settings.bands)
  const places = $derived(bandPlaces(editor.sheet))
  const size = $derived(editor.settings.fontSize * BAND_SCALE * PX_PER_PT)
  const values = $derived<BandValues>({
    title: editor.title ?? '',
    chapter: chapters.findLast((chapter) => chapter.page <= page)?.title ?? '',
    page,
    pages: editor.layout.pages,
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
      style:font-family={FONTS[editor.settings.font].css}
      style:font-size="{size}px"
    >
      {#each band as slot, i (i)}
        {const text = $derived(slotText(slot, values))}
        <span>{slot.show === 'title' || slot.show === 'chapter' ? fitTitle(text, share, editor.sheet.textWidth, size) : text}</span>
      {/each}
      {#if name === 'header' && bands.rule}<i style:--drop="{RULE_DROP}px"></i>{/if}
    </div>
  {/if}
{/each}

<style>
  .band {
    position: absolute;
    right: var(--page-margin);
    left: var(--page-margin);
    height: 1.4em;
    line-height: 1.4;
  }
  /* La ligne d'écriture est à 0,34 em du bas de la boîte. */
  .header {
    bottom: calc(100% - var(--page-margin) + var(--place) - 0.34em);
  }
  .footer {
    bottom: calc(var(--page-margin) - var(--place) - 0.34em);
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
