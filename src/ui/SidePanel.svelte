<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { setAlign, setHeadingNumbered, setStyle, type BlockStyle } from '../editor/commands'
  import { setFigure } from '../editor/figure'
  import { joinPreviousFigure, leaveRow } from '../editor/figure-row'
  import { editor } from '../editor/editor.svelte'
  import type { Align, SideAlign } from '../editor/schema'
  import BibliographyPanel from './BibliographyPanel.svelte'
  import CitationPanel from './CitationPanel.svelte'
  import ContentsPanel from './ContentsPanel.svelte'
  import CrossReferencePanel from './CrossReferencePanel.svelte'
  import EquationPanel from './EquationPanel.svelte'
  import FootnotePanel from './FootnotePanel.svelte'
  import LinkPanel from './LinkPanel.svelte'
  import Select from './Select.svelte'
  import TablePanel from './TablePanel.svelte'

  const styles: Record<BlockStyle, string> = {
    normal: 'Normal',
    heading1: 'Titre 1',
    heading2: 'Titre 2',
    heading3: 'Titre 3',
    quote: 'Citation##quote',
  }
  const aligns: Record<Align, string> = { justify: 'Justifié', left: 'À gauche', center: 'Centré' }
  const figureAligns: Record<SideAlign, string> = { left: 'À gauche', center: 'Centré', right: 'À droite' }

  /** Des images côte à côte se partagent la largeur du texte. */
  const maxWidth = $derived(Math.ceil(20 / (editor.figure?.columns ?? 1)) * 5)

  const keyOf = <K extends string>(labels: Record<K, string>, label: string) =>
    (Object.keys(labels) as K[]).find((key) => labels[key] === label)!
</script>

<aside aria-label={t('Propriétés')}>
  <div class="panel">
    {#if editor.figure}
      <h2>{t('Image')}</h2>
      <label class="field">
        <span class="value">{t('Largeur')} <span>{t('{value} %', { value: Math.min(editor.figure.width, maxWidth) })}</span></span>
        <input
          type="range"
          min="10"
          max={maxWidth}
          step="5"
          value={Math.min(editor.figure.width, maxWidth)}
          oninput={(event) => editor.run(setFigure({ width: event.currentTarget.valueAsNumber }), false)}
        />
      </label>
      <div class="field">
        {t('Alignement')}
        <Select
          label="Alignement"
          large
          options={Object.values(figureAligns)}
          bind:value={
            () => figureAligns[editor.figure?.align ?? 'center'],
            (label) => editor.run(setFigure({ align: keyOf(figureAligns, label) }))
          }
        />
      </div>
      <label class="check">
        <input
          type="checkbox"
          bind:checked={() => editor.figure?.numbered ?? false, (numbered) => editor.run(setFigure({ numbered }))}
        />
        {t('Numéroter cette figure')}
      </label>
      <button type="button" class="action" onclick={editor.replaceImage}>{t("Remplacer l'image…")}</button>
      {#if editor.figure.columns > 1}
        <button type="button" class="action" onclick={() => editor.run(leaveRow)}>{t('Remettre sur sa propre ligne')}</button>
      {:else}
        <button
          type="button"
          class="action"
          disabled={!editor.can(joinPreviousFigure)}
          onclick={() => editor.run(joinPreviousFigure)}
        >
          {t("Placer à côté de l'image précédente")}
        </button>
      {/if}
      <p>{t("La largeur se mesure par rapport au texte. La légende s'écrit sous l'image, dans la page.")}</p>
      <p class="more">{t("Pour mettre des images côte à côte, faites glisser l'une sur la moitié gauche ou droite de l'autre.")}</p>
    {:else if editor.equation}
      <EquationPanel equation={editor.equation} />
    {:else if editor.citation}
      <CitationPanel items={editor.citation} />
    {:else if editor.inBibliography}
      <BibliographyPanel />
    {:else if editor.contents}
      <ContentsPanel contents={editor.contents} />
    {:else if editor.crossReference}
      <CrossReferencePanel reference={editor.crossReference} />
    {:else if editor.link}
      <LinkPanel href={editor.link.href} />
    {:else if editor.inFootnote}
      <FootnotePanel />
    {:else if editor.table}
      <TablePanel table={editor.table} />
    {:else}
      <h2>{t(editor.heading ? 'Titre##heading' : 'Paragraphe')}</h2>
      <div class="field">
        {t('Style')}
        <Select
          label="Style"
          large
          options={Object.values(styles)}
          bind:value={() => styles[editor.style], (label) => editor.run(setStyle(keyOf(styles, label)))}
        />
      </div>
      {#if editor.align}
        <div class="field">
          {t('Alignement')}
          <Select
            label="Alignement"
            large
            options={Object.values(aligns)}
            bind:value={() => aligns[editor.align === 'right' || !editor.align ? 'justify' : editor.align], (label) => editor.run(setAlign(keyOf(aligns, label)))}
          />
        </div>
      {/if}
      {#if editor.heading}
        <label class="check">
          <input
            type="checkbox"
            bind:checked={() => editor.heading?.numbered ?? false, (value) => editor.run(setHeadingNumbered(value))}
          />
          {t('Numéroter ce titre')}
        </label>
        <p>{t("Un titre non numéroté reste dans le plan : c'est l'usage pour un résumé ou une conclusion.")}</p>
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
  /* Partagé avec les panneaux des autres éléments. */
  .panel :global {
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
    .action:disabled {
      color: var(--ink-muted);
      opacity: 0.6;
    }
    .action:hover:not(:disabled) {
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
    .more {
      padding-top: 0;
      border-top: 0;
    }
  }
</style>
