<script lang="ts">
  import { t } from '../../i18n/index.svelte'
  import { editor } from '../../editor/editor.svelte'
  import { insertFootnote, nextFootnote } from '../../editor/footnote'
  import { bibliography } from '../../state/bibliography.svelte'
  import { crossReference } from '../../state/cross-reference.svelte'
  import CitationStyle from '../CitationStyle.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
</script>

<RibbonGroup label="Citer">
  <RibbonButton large label="Insérer une citation" icon="book-marked" onclick={() => bibliography.open()} />
  <div class="col">
    <span class="style">{t('Style de citation')}</span>
    <CitationStyle width="170px" />
  </div>
</RibbonGroup>

<RibbonGroup label="Bibliographie">
  <RibbonButton large label="Gérer les sources" icon="library" onclick={() => bibliography.open()} />
  <div class="col">
    <RibbonButton label="Ajouter une source" icon="plus" onclick={bibliography.openNew} />
    <RibbonButton label="Ajouter par DOI ou ISBN" icon="scan-search" onclick={bibliography.openLookup} />
    <RibbonButton label="Importer (.bib, Zotero)" icon="import" onclick={bibliography.import} />
  </div>
</RibbonGroup>

<RibbonGroup label="Renvois">
  <RibbonButton large label="Renvoi" icon="arrow-right-to-line" onclick={crossReference.open} />
</RibbonGroup>

<RibbonGroup label="Notes">
  <RibbonButton large label="Note de bas de page" icon="panel-bottom" onclick={() => editor.run(insertFootnote)} />
  <RibbonButton large label="Note suivante" icon="arrow-down-to-line" onclick={() => editor.run(nextFootnote)} />
</RibbonGroup>

<style>
  .style {
    padding: 4px 0 0 2px;
    font: var(--ui-label);
  }
</style>
