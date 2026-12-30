<script lang="ts">
  import { untrack } from 'svelte'
  import { t } from '../../i18n/index.svelte'
  import { dialog } from '../../state/dialog.svelte'
  import { messageOf } from '../../state/error'
  import { templates, type OwnTemplate } from '../../state/templates.svelte'
  import Icon from '../icons/Icon.svelte'
  import IconButton from '../IconButton.svelte'

  const { template, onclose }: { template: OwnTemplate; onclose: () => void } = $props()
  let name = $state(untrack(() => template.name))

  async function submit(event: SubmitEvent) {
    event.preventDefault()
    try {
      await templates.update(template.id, { name: name.trim() })
      onclose()
    } catch (error) {
      await dialog.notify("Le modèle n'a pas été renommé", messageOf(error))
    }
  }
</script>

<dialog
  aria-labelledby="rename-title"
  {@attach (element) => {
    element.showModal()
    element.querySelector('input')!.select()
  }}
  oncancel={(event) => {
    event.preventDefault()
    onclose()
  }}
>
  <form onsubmit={submit}>
    <header>
      <h2 id="rename-title">{t('Renommer le modèle')}</h2>
      <IconButton label="Fermer" onclick={onclose}><Icon name="x" size={14} /></IconButton>
    </header>
    <div class="fields">
      <label>
        {t('Nom du modèle')}
        <input type="text" maxlength="80" autocomplete="off" bind:value={name} />
      </label>
    </div>
    <footer>
      <button type="button" onclick={onclose}>{t('Annuler')}</button>
      <button type="submit" class="primary" disabled={!name.trim()}>{t('Renommer')}</button>
    </footer>
  </form>
</dialog>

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
