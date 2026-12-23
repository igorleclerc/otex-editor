<script lang="ts">
  import { insertBlankPage, insertPageBreak } from '../../editor/commands'
  import { insertContents } from '../../editor/contents'
  import { editor } from '../../editor/editor.svelte'
  import { insertFootnote } from '../../editor/footnote'
  import { crossReference } from '../../state/cross-reference.svelte'
  import { titlePageWizard } from '../../state/title-page.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
  import TableButton from './TableButton.svelte'
</script>

<RibbonGroup label="Pages">
  <RibbonButton large label="Page de garde" icon="file-text" onclick={titlePageWizard.open} />
  <div class="col">
    <RibbonButton label="Page blanche" icon="file" onclick={() => editor.run(insertBlankPage)} />
    <RibbonButton label="Saut de page" icon="separator-horizontal" onclick={() => editor.run(insertPageBreak)} />
  </div>
</RibbonGroup>

<RibbonGroup label="Éléments">
  <RibbonButton large label="Image" icon="image" onclick={editor.insertImages} />
  <TableButton />
  <RibbonButton large label="Équation" icon="sigma" onclick={editor.insertEquation} />
</RibbonGroup>

<RibbonGroup label="Liens">
  <div class="col">
    <RibbonButton label="Lien" icon="link" onclick={editor.editLink} />
    <RibbonButton label="Renvoi" icon="arrow-right-to-line" onclick={crossReference.open} />
    <RibbonButton label="Note de bas de page" icon="panel-bottom" onclick={() => editor.run(insertFootnote)} />
  </div>
</RibbonGroup>

<RibbonGroup label="Listes automatiques">
  <RibbonButton large label="Table des matières" icon="table-of-contents" onclick={() => editor.run(insertContents('headings'))} />
  <div class="col">
    <RibbonButton label="Table des figures" icon="images" onclick={() => editor.run(insertContents('figures'))} />
    <RibbonButton label="Table des tableaux" icon="table-properties" onclick={() => editor.run(insertContents('tables'))} />
  </div>
</RibbonGroup>
