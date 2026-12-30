<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { keepOnly, startOf, type Kept } from '../editor/own-templates'
  import { newTexFile } from '../editor/to-tex'
  import { session } from '../state/document.svelte'
  import { templates } from '../state/templates.svelte'
  import Icon from './icons/Icon.svelte'
  import IconButton from './IconButton.svelte'
  import SheetPreview from './SheetPreview.svelte'

  const CHOICES: { id: Kept; label: string; hint: string }[] = [
    { id: 'all', label: 'Tout le document', hint: 'Le texte, les images et les tableaux restent en place.' },
    { id: 'headings', label: 'Les titres, sans le texte', hint: 'Le plan est prêt, il reste à écrire.' },
    { id: 'settings', label: 'Seulement la page de garde et les réglages', hint: 'Le document commence par une page vide.' },
  ]

  let name = $state('')
  let kept = $state<Kept>('all')

  const preview = $derived(
    templates.isSaving ? startOf(keepOnly(editor.document, kept, session.tex ?? newTexFile(editor.document))) : null,
  )

  function openWindow(element: HTMLDialogElement) {
    name = templates.at(session.path)?.name ?? editor.document.attrs.titlePage?.fields.title ?? (session.path ? session.name.replace(/\.tex$/i, '') : '')
    kept = 'all'
    element.showModal()
    element.querySelector<HTMLInputElement>('[name=template-name]')!.select()
  }

  function close() {
    templates.closeDialog()
    editor.focus()
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    if (await session.saveTemplate(name.trim(), kept)) close()
  }
</script>

{#if preview}
  <dialog
    aria-labelledby="save-template-title"
    {@attach openWindow}
    oncancel={(event) => {
      event.preventDefault()
      close()
    }}
  >
    <form onsubmit={submit}>
      <header>
        <h2 id="save-template-title">{t('Enregistrer comme modèle')}</h2>
        <IconButton label="Fermer" onclick={close}><Icon name="x" size={14} /></IconButton>
      </header>
      <div class="body">
        <div class="options">
          <label class="name">
            {t('Nom du modèle')}
            <input type="text" name="template-name" maxlength="80" autocomplete="off" bind:value={name} />
          </label>
          <fieldset>
            <legend>{t('Ce que le modèle garde')}</legend>
            {#each CHOICES as { id, label, hint } (id)}
              <label class="choice">
                <input type="radio" name="template-kept" value={id} bind:group={kept} />
                <span>{t(label)}<small>{t(hint)}</small></span>
              </label>
            {/each}
          </fieldset>
          <p>{t("La police, les marges, l'en-tête, le pied de page et le style des citations sont toujours gardés.")}</p>
        </div>
        <div class="preview" role="img" aria-label={t('Aperçu du modèle')}>
          {#if preview.attrs.titlePage}<SheetPreview doc={preview} height={187} maxWidth={140} isTitlePage />{/if}
          {#key preview}<SheetPreview doc={preview} height={187} maxWidth={preview.attrs.titlePage ? 140 : 290} />{/key}
        </div>
      </div>
      <footer>
        <span>{t('Votre document ne change pas.')}</span>
        <button type="button" onclick={close}>{t('Annuler')}</button>
        <button type="submit" class="primary" disabled={!name.trim()}>{t('Enregistrer')}</button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 720px;
    max-width: calc(100vw - 32px);
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  header {
    display: flex;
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
  }
  .options {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 22px;
    min-width: 0;
    padding: 20px var(--space-5);
  }
  .name {
    display: flex;
    flex-direction: column;
    gap: 6px;
    font: var(--ui-heading);
  }
  .name input {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    font: var(--ui-body);
    user-select: text;
    -webkit-user-select: text;
  }
  fieldset {
    display: flex;
    flex-direction: column;
    gap: 12px;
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
  .choice {
    display: flex;
    align-items: flex-start;
    gap: var(--space-3);
  }
  .choice input {
    margin-top: 2px;
    accent-color: var(--accent);
  }
  .choice span {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }
  small,
  p,
  footer span {
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  p {
    margin: 0;
    padding-top: 12px;
    border-top: 1px solid var(--line);
  }
  .preview {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: 16px;
    width: 330px;
    background: var(--bg-hover);
  }
  footer {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer span {
    flex: 1;
  }
  footer button {
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  footer button:hover {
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
  footer button:focus-visible {
    outline-offset: 2px;
  }
</style>
