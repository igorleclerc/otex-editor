<script lang="ts">
  import type { Snippet } from 'svelte'
  import { t } from '../../i18n/index.svelte'
  import { view } from './view.svelte'

  interface Props {
    label: string
    description?: string
    /** Mots qui mènent aussi à ce réglage, déjà traduits. */
    keywords?: string[]
    /** Le choix se place sous le texte, sur toute la largeur. */
    wide?: boolean
    children: Snippet
  }
  const { label, description = '', keywords = [], wide = false, children }: Props = $props()
</script>

{#if !view.isSearching || view.matches(t(label), t(description), ...keywords)}
  <div class={['setting', { wide }]}>
    <div class="text">
      <strong>{t(label)}</strong>
      {#if description}<small>{t(description)}</small>{/if}
    </div>
    {@render children()}
  </div>
{/if}

<style>
  .setting {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-6);
    padding: var(--space-5) 0;
    border-top: 1px solid var(--line);
  }
  .setting.wide {
    flex-direction: column;
    align-items: stretch;
    gap: var(--space-4);
  }
  strong {
    font: var(--ui-body);
    font-weight: 500;
  }
  small {
    display: block;
    max-width: 440px;
    margin-top: var(--space-1);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
</style>
