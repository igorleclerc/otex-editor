<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
  import { cleanUrl } from '../editor/url'
  import { linkDialog } from '../state/link.svelte'
  import IconButton from './IconButton.svelte'

  const request = $derived(linkDialog.current)
  let address = $state('')
  let text = $state('')
  let isWrong = $state(false)

  function openWindow(element: HTMLDialogElement) {
    address = request!.href
    text = request!.text ?? ''
    isWrong = false
    element.showModal()
    element.querySelector<HTMLInputElement>('[name=address]')!.select()
  }

  function submit(event: SubmitEvent) {
    event.preventDefault()
    const href = cleanUrl(address)
    isWrong = !href
    // Sans texte, le lien montre son adresse, telle qu'elle a été tapée.
    if (href) request!.answer({ href, text: request!.text === null ? null : text.trim() ? text : address.trim() })
    else (event.currentTarget as HTMLFormElement).querySelector<HTMLInputElement>('[name=address]')!.focus()
  }
</script>

{#if request}
  <dialog
    aria-labelledby="link-title"
    {@attach openWindow}
    oncancel={(event) => {
      event.preventDefault()
      request.answer(null)
    }}
  >
    <form onsubmit={submit}>
      <header>
        <h2 id="link-title">{t('Lien')}</h2>
        <IconButton label="Fermer" onclick={() => request.answer(null)}><Icon name="x" size={14} /></IconButton>
      </header>
      <div class="fields">
        <label>
          {t('Adresse')}
          <input
            type="text"
            name="address"
            placeholder={t('www.exemple.fr ou nom@exemple.fr')}
            autocomplete="off"
            spellcheck="false"
            aria-invalid={isWrong}
            aria-describedby={isWrong ? 'link-error' : undefined}
            bind:value={address}
            oninput={() => (isWrong = false)}
          />
        </label>
        {#if isWrong}
          <p id="link-error" role="alert">{t("Cette adresse n'est pas celle d'une page web ou d'un courriel.")}</p>
        {/if}
        {#if request.text !== null}
          <label>
            {t('Texte affiché')}
            <input type="text" name="text" placeholder={address.trim() || t('Le texte du lien')} autocomplete="off" bind:value={text} />
          </label>
        {/if}
      </div>
      <footer>
        <button type="button" onclick={() => request.answer(null)}>{t('Annuler')}</button>
        <button type="submit" class="primary" disabled={!address.trim()}>{t(request.href ? 'Modifier' : 'Insérer')}</button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 440px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
    font: var(--ui-label);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 40px;
    padding: 0 var(--space-3) 0 var(--space-5);
    border-bottom: 1px solid var(--line);
  }
  h2 {
    margin: 0;
    font: var(--ui-title);
  }
  .fields {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-5);
  }
  label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  input {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    user-select: text;
    -webkit-user-select: text;
  }
  input[aria-invalid='true'] {
    border-color: var(--danger);
  }
  p {
    margin: 0;
    color: var(--danger-text);
  }
  footer {
    display: flex;
    justify-content: flex-end;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer button {
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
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
</style>
