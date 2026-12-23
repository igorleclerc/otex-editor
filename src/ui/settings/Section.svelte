<script lang="ts">
  import type { Snippet } from 'svelte'
  import { t } from '../../i18n/index.svelte'
  import { SECTIONS, view, type SectionId } from './view.svelte'

  const { id, children }: { id: SectionId; children: Snippet } = $props()
  const label = $derived(SECTIONS.find((section) => section.id === id)!.label)
</script>

{#if view.isSearching || view.section === id}
  <section aria-labelledby="settings-{id}">
    <h3 id="settings-{id}">{t(label)}</h3>
    {@render children()}
  </section>
{/if}

<style>
  /* Pendant une recherche, une rubrique où rien ne correspond disparaît. */
  section:not(:has(:global(.setting))) {
    display: none;
  }
  h3 {
    margin: 0 0 var(--space-3);
    font: var(--ui-title);
  }
</style>
