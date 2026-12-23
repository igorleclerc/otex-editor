<script lang="ts">
  import Icon from '../icons/Icon.svelte'
  import { t } from '../../i18n/index.svelte'
  import { isTemplate, templateOf } from '../../editor/templates'
  import { session } from '../../state/document.svelte'
  import { recent, type RecentDocument } from '../../state/recent.svelte'
  import IconButton from '../IconButton.svelte'
  import { dayAndTime } from './dates'

  const { documents }: { documents: RecentDocument[] } = $props()
</script>

<div class="frame">
  <table>
    <thead>
      <tr><th class="name">{t('Nom')}</th><th>{t('Modèle')}</th><th class="folder">{t('Emplacement')}</th><th>{t('Ouvert')}</th><th class="remove"></th></tr>
    </thead>
    <tbody>
      {#each documents as document (document.path)}
        <!-- Toute la ligne ouvre le document. Au clavier, le bouton du nom suffit. -->
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
        <tr
          class={{ missing: document.modified === null }}
          onclick={(event) => {
            if (!(event.target as Element).closest('button')) void session.openRecent(document.path)
          }}
        >
          <td>
            <button type="button" class="open" title={document.path} onclick={() => session.openRecent(document.path)}>
              <Icon name="file-text" size={14} />
              <span>{document.name}</span>
            </button>
          </td>
          <td>{isTemplate(document.template) ? t(templateOf(document.template).label) : ''}</td>
          <td title={document.folder}>{document.modified === null ? t('Fichier introuvable') : document.folder}</td>
          <td>{dayAndTime(document.opened)}</td>
          <td>
            <IconButton label={t('Retirer « {name} » de la liste', { name: document.name })} onclick={() => recent.forget(document.path)}>
              <Icon name="x" size={14} />
            </IconButton>
          </td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .frame {
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
  }
  table {
    width: 100%;
    border-collapse: collapse;
    table-layout: fixed;
  }
  th,
  td {
    height: 34px;
    padding: 0 var(--space-4);
    overflow: hidden;
    border-bottom: 1px solid var(--line);
    color: var(--ink-muted);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  th {
    height: 30px;
    font: var(--ui-label);
    font-weight: 500;
  }
  tr:last-child td {
    border-bottom: 0;
  }
  .name {
    width: 32%;
  }
  .folder {
    width: 26%;
  }
  .remove {
    width: 48px;
  }
  tbody tr:hover {
    background: var(--bg-hover);
  }
  td :global([aria-label^='Retirer']) {
    opacity: 0;
  }
  tr:hover td :global([aria-label^='Retirer']),
  td :global([aria-label^='Retirer']:focus-visible) {
    opacity: 1;
  }
  .open {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    width: 100%;
    height: 100%;
    color: var(--ink);
    font-weight: 500;
    text-align: left;
  }
  .open span {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .missing .open {
    color: var(--ink-muted);
  }
</style>
