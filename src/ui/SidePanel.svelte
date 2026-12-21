<script lang="ts">
  import { setAlign, setHeadingNumbered, setStyle, type BlockStyle } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import type { Align } from '../editor/schema'
  import Select from './Select.svelte'
  import Tabs from './Tabs.svelte'

  let active = $state<'properties' | 'preview'>('properties')

  const styles: Record<BlockStyle, string> = {
    normal: 'Normal',
    heading1: 'Titre 1',
    heading2: 'Titre 2',
    heading3: 'Titre 3',
    quote: 'Citation',
  }
  const aligns: Record<Align, string> = { justify: 'Justifié', left: 'À gauche', center: 'Centré' }

  const keyOf = <K extends string>(labels: Record<K, string>, label: string) =>
    (Object.keys(labels) as K[]).find((key) => labels[key] === label)!
</script>

<aside aria-label="Panneau de droite">
  <div class="tabs">
    <Tabs
      label="Panneau de droite"
      prefix="side"
      height="32px"
      padding="var(--space-3)"
      tabs={[
        { id: 'properties', label: 'Propriétés' },
        { id: 'preview', label: 'Aperçu PDF' },
      ]}
      bind:active
    />
  </div>
  <div class="panel" role="tabpanel" id="side-panel" aria-labelledby="side-tab-{active}">
    {#if active === 'properties'}
      <h2>{editor.heading ? 'Titre' : 'Paragraphe'}</h2>
      <div class="field">
        Style
        <Select
          label="Style"
          large
          options={Object.values(styles)}
          bind:value={() => styles[editor.style], (label) => editor.run(setStyle(keyOf(styles, label)))}
        />
      </div>
      {#if editor.align}
        <div class="field">
          Alignement
          <Select
            label="Alignement"
            large
            options={Object.values(aligns)}
            bind:value={() => aligns[editor.align ?? 'justify'], (label) => editor.run(setAlign(keyOf(aligns, label)))}
          />
        </div>
      {/if}
      {#if editor.heading}
        <label class="check">
          <input
            type="checkbox"
            bind:checked={() => editor.heading?.numbered ?? false, (value) => editor.run(setHeadingNumbered(value))}
          />
          Numéroter ce titre
        </label>
        <p>Un titre non numéroté reste dans le plan : c'est l'usage pour un résumé ou une conclusion.</p>
      {/if}
    {:else}
      <p class="empty">L'aperçu PDF s'affichera ici après la première compilation.</p>
    {/if}
  </div>
</aside>

<style>
  aside {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 300px;
    border-left: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .tabs {
    border-bottom: 1px solid var(--line);
  }
  .panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    min-height: 0;
    padding: var(--space-4);
    overflow-y: auto;
    font: var(--ui-label);
  }
  h2 {
    margin: 0;
    font: var(--ui-heading);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .check input {
    accent-color: var(--accent);
  }
  p {
    margin: 0;
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
    color: var(--ink-muted);
  }
  p.empty {
    padding: 0;
    border: 0;
  }
</style>
