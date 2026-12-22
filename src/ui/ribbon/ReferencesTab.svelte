<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down-to-line'
  import ArrowRightToLine from '@lucide/svelte/icons/arrow-right-to-line'
  import BookMarked from '@lucide/svelte/icons/book-marked'
  import Import from '@lucide/svelte/icons/import'
  import Library from '@lucide/svelte/icons/library'
  import Note from '@lucide/svelte/icons/panel-bottom'
  import Plus from '@lucide/svelte/icons/plus'
  import ScanSearch from '@lucide/svelte/icons/scan-search'
  import { editor } from '../../editor/editor.svelte'
  import { insertFootnote, nextFootnote } from '../../editor/footnote'
  import { bibliography } from '../../state/bibliography.svelte'
  import { crossReference } from '../../state/cross-reference.svelte'
  import CitationStyle from '../CitationStyle.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
</script>

<RibbonGroup label="Citer">
  <RibbonButton large label="Insérer une citation" icon={BookMarked} onclick={() => bibliography.open()} />
  <div class="col">
    <span class="style">Style de citation</span>
    <CitationStyle width="170px" />
  </div>
</RibbonGroup>

<RibbonGroup label="Bibliographie">
  <RibbonButton large label="Gérer les sources" icon={Library} onclick={() => bibliography.open()} />
  <div class="col">
    <RibbonButton label="Ajouter une source" icon={Plus} onclick={bibliography.openNew} />
    <RibbonButton label="Ajouter par DOI ou ISBN" icon={ScanSearch} onclick={bibliography.openLookup} />
    <RibbonButton label="Importer (.bib, Zotero)" icon={Import} onclick={bibliography.import} />
  </div>
</RibbonGroup>

<RibbonGroup label="Renvois">
  <RibbonButton large label="Renvoi" icon={ArrowRightToLine} onclick={crossReference.open} />
</RibbonGroup>

<RibbonGroup label="Notes">
  <RibbonButton large label="Note de bas de page" icon={Note} onclick={() => editor.run(insertFootnote)} />
  <RibbonButton large label="Note suivante" icon={ArrowDown} onclick={() => editor.run(nextFootnote)} />
</RibbonGroup>

<style>
  .style {
    padding: 4px 0 0 2px;
    font: var(--ui-label);
  }
</style>
