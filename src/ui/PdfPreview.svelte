<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
  import type { PDFDocumentProxy } from 'pdfjs-dist'
  import { onMount, tick } from 'svelte'
  import { editor } from '../editor/editor.svelte'
  import { dialog } from '../state/dialog.svelte'
  import { pdf } from '../state/pdf.svelte'
  import { print } from '../state/print.svelte'
  import { ui } from '../state/ui.svelte'
  import { zoom } from '../state/zoom.svelte'
  import IconButton from './IconButton.svelte'
  import PdfPage from './PdfPage.svelte'
  import PdfStatus from './PdfStatus.svelte'

  const THUMBNAIL_WIDTH = 84

  let source = $state.raw<PDFDocumentProxy | null>(null)
  let pages = $state<HTMLElement>()

  const width = $derived((editor.sheet.width * zoom.value) / 100)
  const count = $derived(source?.numPages ?? 0)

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
    ui.previewPage = Math.max(1, sheets.findLastIndex((sheet) => sheet.offsetTop <= middle) + 1)
  }

  const goTo = (number: number) => pages?.children[number - 1]?.scrollIntoView({ block: 'start' })

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || dialog.current || print.isOpen) return
    event.preventDefault()
    ui.closePreview()
  }
</script>

<svelte:window {onkeydown} />

<section class="preview" aria-label={t('Aperçu PDF')}>
  <div class="bar">
    <button type="button" class="secondary" onclick={ui.closePreview}>
      <Icon name="arrow-left" size={14} />
      {t('Revenir au document')}
    </button>
    {#if count}
      <span>{t('Page {page} sur {pages}', { page: Math.min(ui.previewPage, count), pages: count })}</span>
      <div class="zoom">
        <IconButton label="Zoom arrière" disabled={!zoom.canZoomOut} onclick={zoom.out}>
          <Icon name="zoom-out" size={16} />
        </IconButton>
        <span>{t('{value} %', { value: zoom.value })}</span>
        <IconButton label="Zoom avant" disabled={!zoom.canZoomIn} onclick={zoom.in}>
          <Icon name="zoom-in" size={16} />
        </IconButton>
      </div>
    {/if}
    <div class="end">
      <PdfStatus />
      {#if pdf.compiling}
        <button type="button" class="secondary" onclick={pdf.cancel}>{t('Annuler')}</button>
      {:else}
        <button type="button" class="secondary" onclick={print.open}>
          <Icon name="printer" size={14} />
          {t('Imprimer')}
        </button>
        <button type="button" class="primary" onclick={pdf.export}>{t('Exporter en PDF')}</button>
      {/if}
    </div>
  </div>

  {#if pdf.compiling && pdf.downloads > 0}
    <p class="note">
      {t("Le moteur PDF télécharge des fichiers LaTeX qui lui manquent. Cela n'arrive qu'une fois. {count} {count|fichier reçu|fichiers reçus}.", {
        count: pdf.downloads,
      })}
    </p>
  {/if}
  {#if pdf.error}
    <div class="note" role="alert">
      {t(pdf.error)}
      <button type="button" class="secondary" onclick={pdf.retry}>{t('Réessayer')}</button>
    </div>
  {:else if pdf.missing.length}
    <p class="note" role="alert">
      {t('La police choisie ne contient pas ces caractères, qui manquent dans le PDF :')} {pdf.missing.slice(0, 20).join(' ')}
    </p>
  {/if}

  <div class="content">
    {#if source}
      <nav aria-label={t('Pages')}>
        {#each { length: count }, i (i)}
          <button type="button" aria-current={ui.previewPage === i + 1 ? 'page' : undefined} onclick={() => goTo(i + 1)}>
            <PdfPage {source} number={i + 1} width={THUMBNAIL_WIDTH} />
            {i + 1}
          </button>
        {/each}
      </nav>
    {/if}
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="pages" role="region" aria-label={t('Pages du PDF')} tabindex="0" bind:this={pages} {onscroll} {@attach zoom.watch}>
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
