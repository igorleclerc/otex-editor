<script lang="ts">
  import { removeCited, setCitedPage } from '../editor/citation'
  import { editor } from '../editor/editor.svelte'
  import type { CitedItem } from '../editor/references'
  import { familyNames } from '../editor/sources'
  import { bibliography } from '../state/bibliography.svelte'

  const { items }: { items: CitedItem[] } = $props()

  const sourceOf = (key: string) => editor.sources.find((source) => source.key === key)
</script>

<h2>Citation</h2>
{#each items as { key, page } (key)}
  {const source = $derived(sourceOf(key))}
  <div class="source">
    {#if source}
      <strong>{source.title || 'Sans titre'}</strong>
      <span>{[familyNames(source.author).join(', '), source.date].filter(Boolean).join(' · ')}</span>
      <label class="field">
        Pages citées
        <input
          type="text"
          value={page}
          placeholder="12 ou 12-14"
          onfocus={() => editor.beginGroup()}
          oninput={(event) => editor.runInGroup(setCitedPage(key, event.currentTarget.value))}
        />
      </label>
      <button type="button" class="action" onclick={() => bibliography.open(key)}>Modifier la source…</button>
    {:else}
      <strong>Source absente</strong>
      <span>« {key} » n'est pas dans la bibliographie de ce document.</span>
    {/if}
    <button type="button" class="action" onclick={() => editor.run(removeCited(key))}>
      {items.length > 1 ? 'Retirer de la citation' : 'Supprimer la citation'}
    </button>
  </div>
{/each}
<button type="button" class="action" onclick={() => bibliography.open()}>Citer aussi une autre source…</button>
<p>Le texte de la citation suit le style du document. Un double clic ouvre la source.</p>

<style>
  .source {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding-bottom: var(--space-4);
    border-bottom: 1px solid var(--line);
  }
  .source span {
    color: var(--ink-muted);
  }
  input {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: inherit;
    font: inherit;
  }
</style>
