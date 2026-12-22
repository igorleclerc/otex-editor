<script lang="ts">
  import ArrowRightToLine from '@lucide/svelte/icons/arrow-right-to-line'
  import BookText from '@lucide/svelte/icons/book-text'
  import Code from '@lucide/svelte/icons/code'
  import File from '@lucide/svelte/icons/file'
  import FileText from '@lucide/svelte/icons/file-text'
  import Image from '@lucide/svelte/icons/image'
  import Images from '@lucide/svelte/icons/images'
  import Link from '@lucide/svelte/icons/link'
  import Note from '@lucide/svelte/icons/panel-bottom'
  import PageBreak from '@lucide/svelte/icons/separator-horizontal'
  import Sigma from '@lucide/svelte/icons/sigma'
  import TableOfContents from '@lucide/svelte/icons/table-of-contents'
  import TableProperties from '@lucide/svelte/icons/table-properties'
  import { insertPageBreak } from '../../editor/commands'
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
  <RibbonButton large label="Page de garde" icon={FileText} onclick={titlePageWizard.open} />
  <div class="col">
    <RibbonButton label="Page blanche" icon={File} />
    <RibbonButton label="Saut de page" icon={PageBreak} onclick={() => editor.run(insertPageBreak)} />
  </div>
</RibbonGroup>

<RibbonGroup label="Éléments">
  <RibbonButton large label="Image" icon={Image} onclick={editor.insertImages} />
  <TableButton />
  <RibbonButton large label="Équation" icon={Sigma} onclick={editor.insertEquation} />
  <RibbonButton large label="Code" icon={Code} />
</RibbonGroup>

<RibbonGroup label="Liens">
  <div class="col">
    <RibbonButton label="Lien" icon={Link} />
    <RibbonButton label="Renvoi" icon={ArrowRightToLine} onclick={crossReference.open} />
    <RibbonButton label="Note de bas de page" icon={Note} onclick={() => editor.run(insertFootnote)} />
  </div>
</RibbonGroup>

<RibbonGroup label="Listes automatiques">
  <RibbonButton large label="Table des matières" icon={TableOfContents} onclick={() => editor.run(insertContents('headings'))} />
  <div class="col">
    <RibbonButton label="Table des figures" icon={Images} onclick={() => editor.run(insertContents('figures'))} />
    <RibbonButton label="Table des tableaux" icon={TableProperties} onclick={() => editor.run(insertContents('tables'))} />
    <RibbonButton label="Glossaire" icon={BookText} />
  </div>
</RibbonGroup>
