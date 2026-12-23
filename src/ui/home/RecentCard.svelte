<script lang="ts">
  import { t } from '../../i18n/index.svelte'
  import { isTemplate, templateOf } from '../../editor/templates'
  import { session } from '../../state/document.svelte'
  import type { RecentDocument } from '../../state/recent.svelte'
  import { dayName } from './dates'

  const { document }: { document: RecentDocument } = $props()
  const details = $derived(
    [
      isTemplate(document.template) && t(templateOf(document.template).label),
      document.modified ? t('modifié {day}', { day: dayName(document.modified) }) : t('introuvable'),
    ]
      .filter(Boolean)
      .join(' · '),
  )
</script>

<button type="button" title={document.path} onclick={() => session.openRecent(document.path)}>
  <span class="sheet" aria-hidden="true"><i class="title"></i><i></i><i></i><i class="short"></i></span>
  <span class="text">
    <span class="name">{document.name}</span>
    <span class="details">{details}</span>
  </span>
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    min-width: 0;
    padding: 10px var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    text-align: left;
  }
  button:hover {
    background: var(--bg-hover);
  }
  .sheet {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 3px;
    width: 34px;
    height: 46px;
    padding: 7px 6px;
    background: var(--page);
    box-shadow: var(--shadow-page);
  }
  i {
    height: 2px;
    background: #dadada;
  }
  i.title {
    width: 70%;
    height: 3px;
    background: #1f1f1f;
  }
  i.short {
    width: 60%;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .name,
  .details {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .name {
    font-weight: 600;
  }
  .details {
    color: var(--ink-muted);
    font: var(--ui-label);
  }
</style>
