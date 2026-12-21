<script lang="ts">
  import type { PDFDocumentProxy } from 'pdfjs-dist'
  import { editor } from '../editor/editor.svelte'
  import { pdf } from '../state/pdf.svelte'
  import PdfPage from './PdfPage.svelte'
  import PdfStatus from './PdfStatus.svelte'

  /** Pause dans la frappe avant de recompiler. */
  const DELAY = 1000

  let source = $state.raw<PDFDocumentProxy | null>(null)
  let width = $state(0)

  // Tant que l'aperçu est ouvert, il suit le document.
  let first = true
  $effect(() => {
    void editor.document
    if (pdf.upToDate) return
    const timer = setTimeout(pdf.update, first ? 0 : DELAY)
    first = false
    return () => clearTimeout(timer)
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
</script>

<div class="preview">
  <div class="bar">
    <PdfStatus />
    {#if pdf.compiling}
      <button type="button" class="secondary" onclick={pdf.cancel}>Annuler</button>
    {:else}
      <button type="button" class="primary" onclick={pdf.export}>Exporter en PDF</button>
    {/if}
  </div>

  {#if pdf.downloads > 0 && pdf.compiling}
    <p class="note">
      La première fois, le moteur PDF télécharge ses fichiers LaTeX. Cela peut prendre une ou deux minutes.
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

  <div class="pages">
    <div class="column" bind:clientWidth={width}>
      {#if source}
        {#each { length: source.numPages }, i (i)}
          <PdfPage {source} number={i + 1} {width} />
        {/each}
      {/if}
    </div>
  </div>
</div>

<style>
  .preview {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-height: 0;
    font: var(--ui-label);
  }
  .bar {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-3);
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--line);
  }
  .bar button {
    flex: none;
  }
  .primary,
  .secondary {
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
    flex: none;
    margin: 0;
    padding: var(--space-4);
    border-bottom: 1px solid var(--line);
    overflow-wrap: anywhere;
  }
  .note button {
    display: block;
    margin-top: var(--space-3);
  }
  .pages {
    flex: 1;
    min-height: 0;
    padding: var(--space-5);
    overflow-y: scroll;
    background: var(--bg-canvas);
  }
  .column {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }
</style>
