<script lang="ts">
  import ArrowDown from '@lucide/svelte/icons/arrow-down-to-line'
  import ArrowRightToLine from '@lucide/svelte/icons/arrow-right-to-line'
  import BookMarked from '@lucide/svelte/icons/book-marked'
  import Image from '@lucide/svelte/icons/image'
  import Import from '@lucide/svelte/icons/import'
  import Library from '@lucide/svelte/icons/library'
  import Note from '@lucide/svelte/icons/panel-bottom'
  import NotebookText from '@lucide/svelte/icons/notebook-text'
  import Plus from '@lucide/svelte/icons/plus'
  import RefreshCw from '@lucide/svelte/icons/refresh-cw'
  import ScanSearch from '@lucide/svelte/icons/scan-search'
  import Table from '@lucide/svelte/icons/table'
  import { editor } from '../../editor/editor.svelte'
  import { insertFootnote, nextFootnote } from '../../editor/footnote'
  import { bibliography } from '../../state/bibliography.svelte'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
</script>

<RibbonGroup label="Citer">
  <RibbonButton large label="Insérer une citation" icon={BookMarked} onclick={() => bibliography.open()} />
  <div class="col">
    <Select
      label="Style de citation"
      width="150px"
      options={['Style : APA 7', 'Style : IEEE', 'Style : ISO 690', 'Style : Chicago']}
    />
    <RibbonButton label="Tout mettre à jour" icon={RefreshCw} />
  </div>
</RibbonGroup>

<RibbonGroup label="Bibliographie">
  <RibbonButton large label="Gérer les sources" icon={Library} onclick={() => bibliography.open()} />
  <div class="col">
    <RibbonButton label="Ajouter une source" icon={Plus} onclick={bibliography.openNew} />
    <RibbonButton label="Ajouter par DOI ou ISBN" icon={ScanSearch} />
    <RibbonButton label="Importer (.bib, Zotero)" icon={Import} />
  </div>
</RibbonGroup>

<RibbonGroup label="Renvois">
  <RibbonButton large label="Renvoi" icon={ArrowRightToLine} />
  <div class="col">
    <RibbonButton label="Légende de figure" icon={Image} />
    <RibbonButton label="Légende de tableau" icon={Table} />
  </div>
</RibbonGroup>

<RibbonGroup label="Notes">
  <RibbonButton large label="Note de bas de page" icon={Note} onclick={() => editor.run(insertFootnote)} />
  <div class="col">
    <RibbonButton label="Note de fin" icon={NotebookText} />
    <RibbonButton label="Note suivante" icon={ArrowDown} onclick={() => editor.run(nextFootnote)} />
  </div>
</RibbonGroup>
