<script lang="ts">
  import { setAlign, setHeadingNumbered, setStyle, type BlockStyle } from '../editor/commands'
  import { setFigure } from '../editor/figure'
  import { editor } from '../editor/editor.svelte'
  import type { Align, FigureAlign } from '../editor/schema'
  import Select from './Select.svelte'

  const styles: Record<BlockStyle, string> = {
    normal: 'Normal',
    heading1: 'Titre 1',
    heading2: 'Titre 2',
    heading3: 'Titre 3',
    quote: 'Citation',
  }
  const aligns: Record<Align, string> = { justify: 'Justifié', left: 'À gauche', center: 'Centré' }
  const figureAligns: Record<FigureAlign, string> = { left: 'À gauche', center: 'Centré', right: 'À droite' }

  const keyOf = <K extends string>(labels: Record<K, string>, label: string) =>
    (Object.keys(labels) as K[]).find((key) => labels[key] === label)!
</script>

<aside aria-label="Propriétés">
  <div class="panel">
    {#if editor.figure}
      <h2>Image</h2>
      <label class="field">
        <span class="value">Largeur <span>{editor.figure.width} %</span></span>
        <input
          type="range"
          min="10"
          max="100"
          step="5"
          value={editor.figure.width}
          oninput={(event) => editor.run(setFigure({ width: event.currentTarget.valueAsNumber }), false)}
        />
      </label>
      <div class="field">
        Alignement
        <Select
          label="Alignement"
          large
          options={Object.values(figureAligns)}
          bind:value={
            () => figureAligns[(editor.figure?.align ?? 'center') as FigureAlign],
            (label) => editor.run(setFigure({ align: keyOf(figureAligns, label) }))
          }
        />
      </div>
      <label class="check">
        <input
          type="checkbox"
          bind:checked={() => editor.figure?.numbered ?? false, (numbered) => editor.run(setFigure({ numbered }))}
        />
        Numéroter cette figure
      </label>
      <button type="button" class="action" onclick={editor.replaceImage}>Remplacer l'image…</button>
      <p>La largeur se mesure par rapport au texte. La légende s'écrit sous l'image, dans la page.</p>
    {:else}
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
  .value {
    display: flex;
    justify-content: space-between;
  }
  .field input {
    width: 100%;
    accent-color: var(--accent);
  }
  .action {
    height: var(--size-control-lg);
    border: 1px solid var(--line);
    background: var(--bg-raised);
  }
  .action:hover {
    background: var(--bg-hover);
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
</style>
