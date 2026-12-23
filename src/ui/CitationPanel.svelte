<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { removeCited, setCitedPage } from '../editor/citation'
  import { editor } from '../editor/editor.svelte'
  import type { CitedItem } from '../editor/references'
  import { familyNames } from '../editor/sources'
  import { bibliography } from '../state/bibliography.svelte'

  const { items }: { items: CitedItem[] } = $props()

  const sourceOf = (key: string) => editor.sources.find((source) => source.key === key)
</script>

<h2>{t('Citation')}</h2>
{#each items as { key, page } (key)}
  {const source = $derived(sourceOf(key))}
  <div class="source">
    {#if source}
      <strong>{source.title || t('Sans titre')}</strong>
      <span>{[familyNames(source.author).join(', '), source.date].filter(Boolean).join(' · ')}</span>
      <label class="field">
        {t('Pages citées')}
        <input
          type="text"
          value={page}
          placeholder={t('12 ou 12-14')}
          onfocus={() => editor.beginGroup()}
          oninput={(event) => editor.runInGroup(setCitedPage(key, event.currentTarget.value))}
        />
      </label>
      <button type="button" class="action" onclick={() => bibliography.open(key)}>{t('Modifier la source…')}</button>
    {:else}
      <strong>{t('Source absente')}</strong>
      <span>{t("« {key} » n'est pas dans la bibliographie de ce document.", { key })}</span>
    {/if}
    <button type="button" class="action" onclick={() => editor.run(removeCited(key))}>
      {t(items.length > 1 ? 'Retirer de la citation' : 'Supprimer la citation')}
    </button>
  </div>
{/each}
<button type="button" class="action" onclick={() => bibliography.open()}>{t('Citer aussi une autre source…')}</button>
<p>{t('Le texte de la citation suit le style du document. Un double clic ouvre la source.')}</p>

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
