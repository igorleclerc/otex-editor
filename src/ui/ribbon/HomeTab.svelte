<script lang="ts">
  import AlignCenter from '@lucide/svelte/icons/text-align-center'
  import AlignJustify from '@lucide/svelte/icons/text-align-justify'
  import AlignLeft from '@lucide/svelte/icons/text-align-start'
  import ClipboardPaste from '@lucide/svelte/icons/clipboard-paste'
  import Copy from '@lucide/svelte/icons/copy'
  import Image from '@lucide/svelte/icons/image'
  import List from '@lucide/svelte/icons/list'
  import ListOrdered from '@lucide/svelte/icons/list-ordered'
  import Quote from '@lucide/svelte/icons/text-quote'
  import Replace from '@lucide/svelte/icons/replace'
  import Scissors from '@lucide/svelte/icons/scissors'
  import Search from '@lucide/svelte/icons/search'
  import Sigma from '@lucide/svelte/icons/sigma'
  import SmallCaps from '@lucide/svelte/icons/a-large-small'
  import Subscript from '@lucide/svelte/icons/subscript'
  import Superscript from '@lucide/svelte/icons/superscript'
  import Table from '@lucide/svelte/icons/table'
  import BookMarked from '@lucide/svelte/icons/book-marked'
  import IconButton from '../IconButton.svelte'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'

  const icon = { size: 16, strokeWidth: 1.5 }
  const styles = ['Normal', 'Titre 1', 'Titre 2', 'Citation']
  let style = $state('Titre 1')
</script>

<RibbonGroup label="Presse-papiers">
  <RibbonButton large label="Coller" icon={ClipboardPaste} />
  <div class="col">
    <RibbonButton label="Couper" icon={Scissors} />
    <RibbonButton label="Copier" icon={Copy} />
  </div>
</RibbonGroup>

<RibbonGroup label="Police">
  <div class="col">
    <div class="row">
      <Select label="Police" width="150px" options={['Latin Modern Roman', 'Times', 'Palatino']} />
      <Select label="Taille" width="52px" value="12" options={['10', '11', '12']} />
    </div>
    <div class="row">
      <IconButton label="Gras (Ctrl+B)"><b>G</b></IconButton>
      <IconButton label="Italique (Ctrl+I)" pressed><i>I</i></IconButton>
      <IconButton label="Souligné (Ctrl+U)"><u>S</u></IconButton>
      <IconButton label="Exposant"><Superscript {...icon} /></IconButton>
      <IconButton label="Indice"><Subscript {...icon} /></IconButton>
      <IconButton label="Petites capitales"><SmallCaps {...icon} /></IconButton>
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="Paragraphe">
  <div class="col">
    <div class="row">
      <IconButton label="Liste à puces"><List {...icon} /></IconButton>
      <IconButton label="Liste numérotée"><ListOrdered {...icon} /></IconButton>
      <IconButton label="Citation"><Quote {...icon} /></IconButton>
    </div>
    <div class="row">
      <IconButton label="Aligner à gauche"><AlignLeft {...icon} /></IconButton>
      <IconButton label="Centrer"><AlignCenter {...icon} /></IconButton>
      <IconButton label="Justifier" pressed><AlignJustify {...icon} /></IconButton>
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="Styles">
  {#each styles as name, i (name)}
    <button type="button" class="style s{i}" aria-pressed={style === name} onclick={() => (style = name)}>
      {name}
    </button>
  {/each}
</RibbonGroup>

<RibbonGroup label="Insérer">
  <RibbonButton large label="Équation" icon={Sigma} />
  <RibbonButton large label="Image" icon={Image} />
  <RibbonButton large label="Tableau" icon={Table} />
  <RibbonButton large label="Citer" icon={BookMarked} />
</RibbonGroup>

<RibbonGroup label="Édition">
  <div class="col">
    <RibbonButton label="Rechercher" icon={Search} />
    <RibbonButton label="Remplacer" icon={Replace} />
  </div>
</RibbonGroup>

<style>
  .style {
    width: 76px;
    height: 52px;
    border: 1px solid var(--line);
    background: var(--bg-raised);
    font: 400 14px/20px var(--doc);
  }
  .style:hover {
    border-color: var(--line-strong);
  }
  .style[aria-pressed='true'] {
    border: 2px solid var(--accent);
  }
  .s1 {
    font-size: 17px;
    font-weight: 700;
  }
  .s2 {
    font-size: 15px;
    font-weight: 700;
  }
  .s3 {
    font-style: italic;
  }
</style>
