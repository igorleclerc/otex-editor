<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { keysOf } from './platform'

  /** Écrit comme sous Windows : « Ctrl+Maj+S ». */
  const { keys }: { keys: string } = $props()
</script>

<kbd class="shortcut">{#each keysOf(keys) as key, i (i)}<kbd>{t(key)}</kbd>{/each}</kbd>

<style>
  .shortcut {
    display: inline-flex;
    flex: none;
    gap: 3px;
  }
  .shortcut kbd {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 18px;
    height: 18px;
    padding: 0 4px;
    border: 1px solid var(--line);
    border-bottom-width: 2px;
    border-radius: var(--radius-md);
    background: var(--bg-panel);
    color: var(--ink-muted);
    font: 400 11px/1 var(--sans);
  }
</style>
