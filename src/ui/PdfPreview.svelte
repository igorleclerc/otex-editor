<script lang="ts">
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import ZoomIn from '@lucide/svelte/icons/zoom-in'
  import ZoomOut from '@lucide/svelte/icons/zoom-out'
  import type { PDFDocumentProxy } from 'pdfjs-dist'
  import { onMount, tick } from 'svelte'
  import { editor } from '../editor/editor.svelte'
  import { PAGE } from '../editor/pagination'
  import { dialog } from '../state/dialog.svelte'
  import { pdf } from '../state/pdf.svelte'
  import { ui } from '../state/ui.svelte'
  import IconButton from './IconButton.svelte'
  import PdfPage from './PdfPage.svelte'
  import PdfStatus from './PdfStatus.svelte'

  const ZOOMS = [50, 75, 100, 125, 150, 200]
  const THUMBNAIL_WIDTH = 84

  let source = $state.raw<PDFDocumentProxy | null>(null)
  let zoom = $state(100)
  let page = $state(1)
  let pages = $state<HTMLElement>()

  const width = $derived((PAGE.width * zoom) / 100)
  const count = $derived(source?.numPages ?? 0)
  const zoomTo = (step: 1 | -1) => (zoom = ZOOMS[ZOOMS.indexOf(zoom) + step] ?? zoom)

  onMount(() => {
    pages?.focus()
    // Le document n'accepte le focus qu'une fois l'aperçu retiré.
    return () => void tick().then(() => editor.focus())
  })

  // Le document peut encore changer ici, par exemple si on en ouvre un autre.
  $effect(() => {
    if (!pdf.upToDate) void pdf.update()
  })

  $effect(() => {
    const { data } = pdf
    if (!data) return
    let closed = false
    let loaded: PDFDocumentProxy | undefined
    void import('./pdf-reader').then(async ({ openPdf }) => {
      if (closed) return
      loaded = await openPdf(data)
      if (closed) void loaded.loadingTask.destroy()
      else source = loaded
    })
    return () => {
      closed = true
      // Laisse aux pages le temps de passer au document suivant.
      setTimeout(() => void loaded?.loadingTask.destroy(), 5000)
    }
  })

  /** La page courante est celle qui occupe le milieu de la zone visible. */
  function onscroll() {
    const middle = pages!.scrollTop + pages!.clientHeight / 2
    const sheets = [...pages!.children] as HTMLElement[]
    page = Math.max(1, sheets.findLastIndex((sheet) => sheet.offsetTop <= middle) + 1)
  }

  const goTo = (number: number) => pages?.children[number - 1]?.scrollIntoView({ block: 'start' })

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || dialog.current) return
    event.preventDefault()
    ui.closePreview()
  }
</script>

<svelte:window {onkeydown} />

<section class="preview" aria-label="Aperçu PDF">
  <div class="bar">
    <button type="button" class="secondary" onclick={ui.closePreview}>
      <ArrowLeft size={14} strokeWidth={1.5} aria-hidden="true" />
      Revenir au document
    </button>
    {#if count}
      <span>Page {Math.min(page, count)} sur {count}</span>
      <div class="zoom">
        <IconButton label="Zoom arrière" disabled={zoom === ZOOMS[0]} onclick={() => zoomTo(-1)}>
          <ZoomOut size={16} strokeWidth={1.5} />
        </IconButton>
        <span>{zoom} %</span>
        <IconButton label="Zoom avant" disabled={zoom === ZOOMS.at(-1)} onclick={() => zoomTo(1)}>
          <ZoomIn size={16} strokeWidth={1.5} />
        </IconButton>
      </div>
    {/if}
    <div class="end">
      <PdfStatus />
      {#if pdf.compiling}
        <button type="button" class="secondary" onclick={pdf.cancel}>Annuler</button>
      {:else}
        <button type="button" class="primary" onclick={pdf.export}>Exporter en PDF</button>
      {/if}
    </div>
  </div>

  {#if pdf.compiling && pdf.downloads > 0}
    <p class="note">
      Le moteur PDF télécharge des fichiers LaTeX qui lui manquent. Cela n'arrive qu'une fois.
      {pdf.downloads}
      {pdf.downloads > 1 ? 'fichiers reçus' : 'fichier reçu'}.
    </p>
  {/if}
  {#if pdf.error}
    <div class="note" role="alert">
      {pdf.error}
      <button type="button" class="secondary" onclick={pdf.retry}>Réessayer</button>
    </div>
  {:else if pdf.missing.length}
    <p class="note" role="alert">
      La police choisie ne contient pas ces caractères, qui manquent dans le PDF : {pdf.missing.slice(0, 20).join(' ')}
    </p>
  {/if}

  <div class="content">
    {#if source}
      <nav aria-label="Pages">
        {#each { length: count }, i (i)}
          <button type="button" aria-current={page === i + 1 ? 'page' : undefined} onclick={() => goTo(i + 1)}>
            <PdfPage {source} number={i + 1} width={THUMBNAIL_WIDTH} />
            {i + 1}
          </button>
        {/each}
      </nav>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="pages" role="region" aria-label="Pages du PDF" tabindex="0" bind:this={pages} {onscroll}>
      {#if source}
        {#each { length: count }, i (i)}
          <PdfPage {source} number={i + 1} {width} />
        {/each}
      {/if}
    </div>
  </div>
</section>

<style>
  .preview {
    position: absolute;
    inset: 0;
    display: flex;
    flex-direction: column;
    background: var(--bg-canvas);
    font: var(--ui-label);
  }
  .bar {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-5);
    height: 36px;
    padding: 0 var(--space-4);
    border-bottom: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .zoom,
  .end {
    display: flex;
    align-items: center;
    gap: var(--space-2);
  }
  .zoom span {
    min-width: 40px;
    text-align: center;
  }
  .end {
    gap: var(--space-4);
    margin-left: auto;
  }
  .primary,
  .secondary {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--size-control-lg);
    padding: 0 var(--space-4);
    border: 1px solid var(--line);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  .secondary:hover {
    background: var(--bg-hover);
  }
  .primary {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 500;
  }
  .note {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-4);
    margin: 0;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--line);
    background: var(--bg-panel);
    overflow-wrap: anywhere;
  }
  .content {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  nav {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    width: 132px;
    padding: var(--space-4) 0;
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  nav button {
    display: flex;
    flex: none;
    flex-direction: column;
    align-items: center;
    gap: var(--space-2);
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  nav [aria-current='page'] :global(.page) {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }
  .pages {
    position: relative;
    display: flex;
    flex: 1;
    flex-direction: column;
    /* `safe` garde le bord gauche accessible quand la page dépasse de la fenêtre. */
    align-items: safe center;
    gap: var(--space-6);
    min-width: 0;
    padding: var(--space-6);
    overflow: auto;
    outline: none;
    scroll-padding: var(--space-6);
  }
</style>
