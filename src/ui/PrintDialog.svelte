<script lang="ts">
  import type { PDFDocumentProxy } from 'pdfjs-dist'
  import { t } from '../i18n/index.svelte'
  import { pdf } from '../state/pdf.svelte'
  import { print } from '../state/print.svelte'
  import Icon from './icons/Icon.svelte'
  import IconButton from './IconButton.svelte'
  import PdfPage from './PdfPage.svelte'

  /** La place offerte à la feuille, en pixels. */
  const AREA = { width: 540, height: 452 }
  const CHOICES = [1, 2] as const

  let source = $state.raw<PDFDocumentProxy | null>(null)
  /** Hauteur d'une page pour une largeur de 1. */
  let ratio = $state(297 / 210)
  let position = $state(0)

  const isReady = $derived(!!source && pdf.upToDate && !pdf.compiling && !pdf.error)
  const at = $derived(Math.max(0, Math.min(position, print.sheets.length - 1)))
  const shown = $derived(print.sheets[at] ?? [])
  const isTwo = $derived(print.perSheet === 2)
  /** Deux pages en largeur se posent l'une sous l'autre, comme dans `print-sheets.ts`. */
  const isStacked = $derived(ratio < 1)
  const width = $derived(
    Math.floor(
      Math.min(
        AREA.width / (isTwo && !isStacked ? 2 : 1),
        AREA.height / ratio / (isTwo && isStacked ? 2 : 1),
      ),
    ),
  )

  $effect(() => {
    const { data, upToDate, compiling, error } = pdf
    if (!print.isOpen || !data || !upToDate || compiling || error) return
    let closed = false
    let loaded: PDFDocumentProxy | undefined
    void import('./pdf-reader').then(async ({ openPdf }) => {
      if (closed) return
      loaded = await openPdf(data)
      const { width, height } = (await loaded.getPage(1)).getViewport({ scale: 1 })
      if (closed) return void loaded.loadingTask.destroy()
      ratio = height / width
      position = 0
      print.count = loaded.numPages
      source = loaded
    })
    return () => {
      closed = true
      source = null
      setTimeout(() => void loaded?.loadingTask.destroy(), 1000)
    }
  })

  function choose(which: typeof print.which) {
    print.which = which
    position = 0
  }
</script>

{#if print.isOpen}
  <dialog
    aria-labelledby="print-title"
    {@attach (element) => {
      element.showModal()
      element.querySelector('input')?.focus()
    }}
    oncancel={(event) => {
      event.preventDefault()
      print.close()
    }}
  >
    <form
      onsubmit={(event) => {
        event.preventDefault()
        void print.send()
      }}
    >
      <header>
        <h2 id="print-title">{t('Imprimer')}</h2>
        <IconButton label="Fermer" onclick={print.close}><Icon name="x" size={14} /></IconButton>
      </header>
      <div class="body">
        <div class="options" inert={print.progress !== null}>
          <fieldset>
            <legend>{t('Pages à imprimer')}</legend>
            <label>
              <input type="radio" name="print-pages" checked={print.which === 'all'} onchange={() => choose('all')} />
              {isReady ? t('Toutes les pages ({count})', { count: print.count }) : t('Toutes les pages')}
            </label>
            <label>
              <input type="radio" name="print-pages" checked={print.which === 'current'} onchange={() => choose('current')} />
              {isReady ? t('La page affichée ({page})', { page: print.current }) : t('La page affichée')}
            </label>
            <label>
              <input type="radio" name="print-pages" checked={print.which === 'some'} onchange={() => choose('some')} />
              {t('Certaines pages')}
            </label>
            <div class="range">
              <input
                type="text"
                aria-label={t('Certaines pages')}
                aria-describedby="print-hint"
                aria-invalid={print.pages === null}
                bind:value={print.range}
                onfocus={() => choose('some')}
              />
              <span id="print-hint">{t('Par exemple : 1, 3-8')}</span>
            </div>
          </fieldset>
          {#if print.hasTitlePage}
            <label>
              <input type="checkbox" bind:checked={print.withTitlePage} disabled={print.which === 'current'} />
              {t('Imprimer la page de garde')}
            </label>
          {/if}
          <fieldset>
            <legend>{t('Pages par feuille')}</legend>
            <div class="choices">
              {#each CHOICES as count (count)}
                <button
                  type="button"
                  aria-pressed={print.perSheet === count}
                  onclick={() => {
                    print.perSheet = count
                    position = 0
                  }}
                >
                  <span class={['sheet', { two: count === 2 }]} aria-hidden="true">
                    {#each { length: count }, i (i)}<i></i>{/each}
                  </span>
                  {t('{count} {count|page|pages}', { count })}
                </button>
              {/each}
            </div>
          </fieldset>
          <p>{t("L'imprimante, les copies, la couleur et le recto verso se choisissent à l'étape suivante.")}</p>
        </div>
        <div class="preview">
          <div class="area">
            {#if pdf.error}
              <div class="message" role="alert">
                {t(pdf.error)}
                <button type="button" class="secondary" onclick={pdf.retry}>{t('Réessayer')}</button>
              </div>
            {:else if !isReady}
              <p class="message" role="status">{t('Préparation des pages…')}</p>
            {:else if shown.length}
              <div
                class={['paper', { stacked: isStacked }]}
                style:width="{width * (isTwo && !isStacked ? 2 : 1)}px"
                style:height="{Math.floor(width * ratio) * (isTwo && isStacked ? 2 : 1)}px"
              >
                {#each shown as number (number)}<PdfPage source={source!} {number} {width} />{/each}
              </div>
            {:else}
              <p class="message">{t('Aucune page à montrer')}</p>
            {/if}
          </div>
          <div class="position">
            {#if isReady && shown.length}
              <IconButton label="Feuille précédente" disabled={at === 0} onclick={() => (position = at - 1)}>
                <span class="left"><Icon name="chevron-down" size={16} /></span>
              </IconButton>
              <span>{t('Feuille {sheet} sur {sheets}', { sheet: at + 1, sheets: print.sheets.length })}</span>
              <IconButton label="Feuille suivante" disabled={at === print.sheets.length - 1} onclick={() => (position = at + 1)}>
                <span class="right"><Icon name="chevron-down" size={16} /></span>
              </IconButton>
            {/if}
          </div>
        </div>
      </div>
      <footer>
        <span class={{ error: print.pages === null }} role="status">
          {#if print.progress !== null}
            {t('Préparation des feuilles : {percent} %', { percent: Math.round(print.progress * 100) })}
          {:else if !isReady}
            {''}
          {:else if print.pages === null}
            {t('Écrivez des numéros de page, par exemple 1, 3-8')}
          {:else if !print.pages.length}
            {t('Aucune page choisie')}
          {:else}
            {t('{pages} {pages|page|pages} sur {sheets} {sheets|feuille|feuilles}, sans recto verso', {
              pages: print.pages.length,
              sheets: print.sheets.length,
            })}
          {/if}
        </span>
        <button type="button" onclick={print.close}>{t('Annuler')}</button>
        <button type="submit" class="primary" disabled={!isReady || !shown.length || print.progress !== null}>{t('Imprimer…')}</button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 900px;
    max-width: calc(100vw - 32px);
    height: 620px;
    max-height: calc(100vh - 32px);
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  form {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: 44px;
    padding: 0 var(--space-3) 0 var(--space-5);
    border-bottom: 1px solid var(--line);
  }
  h2 {
    margin: 0;
    font: var(--ui-title);
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .options {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-6);
    width: 300px;
    padding: 20px var(--space-5);
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  fieldset {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 10px;
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 10px;
    padding: 0;
    font: var(--ui-heading);
  }
  label {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  input {
    accent-color: var(--accent);
  }
  .range {
    display: flex;
    flex-direction: column;
    gap: 6px;
    padding-left: 22px;
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .range input {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: var(--ink);
    font: var(--ui-body);
    user-select: text;
    -webkit-user-select: text;
  }
  .range input[aria-invalid='true'] {
    border-color: var(--danger);
  }
  .choices {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .choices button {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 6px;
    padding: 10px 0;
    border: 1px solid var(--line);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  .choices button:hover {
    background: var(--bg-hover);
  }
  .choices button[aria-pressed='true'] {
    border-color: var(--accent);
    background: var(--accent-soft);
    font-weight: 600;
  }
  .sheet {
    display: flex;
    align-items: center;
    height: 36px;
  }
  .sheet i {
    width: 25px;
    height: 35px;
    border: 1px solid var(--line-strong);
    /* Des lignes de texte. */
    background:
      repeating-linear-gradient(transparent 0 4px, #8a8a8a 4px 5px) content-box no-repeat,
      var(--page);
    padding: 3px 4px 6px;
  }
  .sheet.two i {
    width: 18px;
    height: 25px;
  }
  .sheet i + i {
    border-left: 0;
  }
  .options p {
    margin: auto 0 0;
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .preview {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    background: var(--bg-canvas);
  }
  .area {
    display: flex;
    flex: 1;
    align-items: center;
    justify-content: center;
    min-height: 0;
    overflow: hidden;
  }
  .paper {
    display: flex;
    flex: none;
    background: #fff;
    box-shadow: var(--shadow-page);
  }
  .paper.stacked {
    flex-direction: column;
  }
  /* L'ombre est celle de la feuille, pas de chaque page. */
  .paper :global(.page) {
    box-shadow: none;
  }
  .message {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: var(--space-4);
    max-width: 380px;
    margin: 0;
    color: var(--ink-muted);
    text-align: center;
    overflow-wrap: anywhere;
  }
  .position {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: var(--space-4);
    height: 40px;
    font: var(--ui-label);
  }
  .position > span {
    min-width: 110px;
    text-align: center;
  }
  .left,
  .right {
    display: flex;
    rotate: 90deg;
  }
  .right {
    rotate: -90deg;
  }
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer span {
    flex: 1;
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  footer span.error {
    color: var(--danger-text);
  }
  footer button,
  .secondary {
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
    color: var(--ink);
    font: var(--ui-label);
  }
  footer button:hover,
  .secondary:hover {
    background: var(--bg-hover);
  }
  footer .primary,
  footer .primary:hover {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  footer .primary:disabled {
    opacity: 0.5;
  }
</style>
