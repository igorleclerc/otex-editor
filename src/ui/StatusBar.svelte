<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { locale, t } from '../i18n/index.svelte'
  import { setDocumentAttr } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import { session } from '../state/document.svelte'
  import { latexWork } from '../state/latex-work.svelte'
  import { pdf } from '../state/pdf.svelte'
  import { zoom } from '../state/zoom.svelte'
  import IconButton from './IconButton.svelte'
  import { withKeys } from './platform'
  import Select from './Select.svelte'
  import PdfStatus from './PdfStatus.svelte'

  const LANGUAGES = { fr: 'Français', en: 'Anglais' }
  const icon = { size: 14, strokeWidth: 1.5 }
  const count = $derived(new Intl.NumberFormat(locale()))
</script>

<footer>
  <div class="side">
    <span>{t('Page {page} sur {pages}', { page: editor.layout.page, pages: editor.layout.pages })}</span>
    <span>{count.format(editor.words)} {t('{count|mot|mots}', { count: editor.words })}</span>
    <Select
      label="Langue du document"
      plain
      width="auto"
      options={Object.values(LANGUAGES)}
      bind:value={
        () => LANGUAGES[editor.language],
        (label) => editor.run(setDocumentAttr('language', label === LANGUAGES.fr ? 'fr' : 'en'))
      }
    />
  </div>
  <span class="file" title={session.path}>{session.name}{editor.modified ? ` ${t('(modifié)')}` : ''}</span>
  <div class="side right">
    {#if latexWork.isRunning}<span class="work" role="status">{t('Mise en page et schémas en cours…')}</span>{/if}
    {#if pdf.compiling || pdf.exported || pdf.status === 'error'}<PdfStatus />{/if}
    <div class="zoom" role="group" aria-label={t('Zoom')}>
      <IconButton label="Zoom arrière (Ctrl+-)" disabled={!zoom.canZoomOut} onclick={zoom.out}><Icon name="minus" size={16} /></IconButton>
      <button type="button" title={withKeys(t('Revenir à 100 % (Ctrl+0)'))} onclick={zoom.reset}>{t('{value} %', { value: zoom.value })}</button>
      <IconButton label="Zoom avant (Ctrl++)" disabled={!zoom.canZoomIn} onclick={zoom.in}><Icon name="plus" size={16} /></IconButton>
    </div>
  </div>
</footer>

<style>
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-5);
    height: var(--size-statusbar);
    padding: 0 var(--space-4);
    border-top: 1px solid var(--line);
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  /* Les deux côtés se partagent la place : le nom du fichier reste au milieu. */
  .side {
    display: flex;
    flex: 1 0 0;
    align-items: center;
    gap: var(--space-5);
    white-space: nowrap;
  }
  .right {
    justify-content: flex-end;
  }
  .file {
    overflow: hidden;
    color: var(--ink);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .work {
    display: flex;
    align-items: center;
    gap: 6px;
    white-space: nowrap;
  }
  .work::before {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--accent);
    content: '';
  }
  .zoom {
    display: flex;
    align-items: center;
  }
  .zoom > button {
    min-width: 48px;
    height: var(--size-control);
    text-align: center;
  }
  .zoom > button:hover {
    background: var(--bg-hover);
  }
</style>
