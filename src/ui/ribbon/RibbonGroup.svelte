<script lang="ts">
  import { t } from '../../i18n/index.svelte'
  import type { Snippet } from 'svelte'

  let { label, children }: { label: string; children: Snippet } = $props()
</script>

<div class="group" role="group" aria-label={t(label)}>
  <div class="tools">{@render children()}</div>
  <div class="label" aria-hidden="true">{t(label)}</div>
</div>

<style>
  .group {
    display: flex;
    flex: none;
    flex-direction: column;
    justify-content: space-between;
    padding: 0 var(--space-4);
    border-right: 1px solid var(--line);
  }
  .group:last-child {
    border-right: 0;
  }
  .tools {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }
  .label {
    padding-bottom: var(--space-2);
    color: var(--ink-muted);
    font: var(--ui-caption);
    text-align: center;
  }
  /* Colonne de petits boutons ou de listes, à placer dans un groupe. */
  .tools :global(.col) {
    display: flex;
    flex-direction: column;
    gap: var(--space-1);
  }
  .tools :global(.row) {
    display: flex;
    gap: var(--space-1);
  }
</style>
