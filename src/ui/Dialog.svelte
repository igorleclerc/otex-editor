<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import Icon from './icons/Icon.svelte'
  import { dialog } from '../state/dialog.svelte'
  import IconButton from './IconButton.svelte'
  import Shortcut from './Shortcut.svelte'

  const question = $derived(dialog.current)
</script>

{#if question}
  <dialog
    aria-labelledby="dialog-title"
    aria-describedby={question.message ? 'dialog-message' : undefined}
    {@attach (element) => {
      element.showModal()
      element.querySelector<HTMLButtonElement>('.primary')?.focus()
    }}
    oncancel={(event) => {
      event.preventDefault()
      question.answer(question.cancel)
    }}
  >
    <header>
      <h2 id="dialog-title">{t(question.title)}</h2>
      <IconButton label="Fermer" onclick={() => question.answer(question.cancel)}>
        <Icon name="x" size={14} />
      </IconButton>
    </header>
    {#if question.message}<p id="dialog-message">{t(question.message)}</p>{/if}
    {#if question.rows}
      <dl>
        {#each question.rows as [name, value] (name)}
          <div><dt>{t(name)}</dt><dd>{#if question.areShortcuts}<Shortcut keys={value} />{:else}{t(value)}{/if}</dd></div>
        {/each}
      </dl>
    {/if}
    <footer>
      {#each question.actions as action, i (action.id)}
        <button
          type="button"
          class={{ primary: i === question.actions.length - 1 }}
          onclick={() => question.answer(action.id)}
        >
          {t(action.label)}
        </button>
      {/each}
    </footer>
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
  p {
    margin: 0;
    padding: var(--space-5);
    overflow-wrap: anywhere;
  }
  dl {
    max-height: 60vh;
    margin: 0;
    padding: var(--space-3) var(--space-5);
    overflow-y: auto;
  }
  p + dl {
    padding-top: 0;
  }
  dl div {
    display: flex;
    justify-content: space-between;
    gap: var(--space-5);
    padding: 5px 0;
    font: var(--ui-label);
  }
  dl div + div {
    border-top: 1px solid var(--line);
  }
  dt {
    color: var(--ink-muted);
  }
  dd {
    margin: 0;
    text-align: right;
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
  footer button:focus-visible {
    outline-offset: 2px;
  }
</style>
