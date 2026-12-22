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
  import BookMarked from '@lucide/svelte/icons/book-marked'
  import { setAlign, setFont, setFontSize, setStyle, toggleList, toggleQuote, type BlockStyle } from '../../editor/commands'
  import { editor } from '../../editor/editor.svelte'
  import { bibliography } from '../../state/bibliography.svelte'
  import { searchPanel } from '../../state/search.svelte'
  import { setFigure } from '../../editor/figure'
  import type { Align, MarkName } from '../../editor/schema'
  import { fontByLabel, fontLabels, FONTS } from '../../editor/typography'
  import IconButton from '../IconButton.svelte'
  import Select from '../Select.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
  import TableButton from './TableButton.svelte'

  const icon = { size: 16, strokeWidth: 1.5 }
  const styles: { id: BlockStyle; label: string }[] = [
    { id: 'normal', label: 'Normal' },
    { id: 'heading1', label: 'Titre 1' },
    { id: 'heading2', label: 'Titre 2' },
    { id: 'quote', label: 'Citation' },
  ]

  const sizes = ['8', '9', '10', '11', '12', '14', '16', '18', '20', '24']

  const mark = (name: MarkName) => ({ pressed: editor.hasMark(name), onclick: () => editor.toggleMark(name) })
  const align = (value: Align) => ({
    pressed: (editor.figure?.align ?? editor.align) === value,
    // Une image ou une cellule ne se justifie pas.
    disabled: editor.figure || editor.table?.cellAlign ? value === 'justify' : editor.align === null,
    onclick: () => editor.run(editor.figure && value !== 'justify' ? setFigure({ align: value }) : setAlign(value)),
  })
</script>

<RibbonGroup label="Presse-papiers">
  <RibbonButton large label="Coller" icon={ClipboardPaste} onclick={editor.paste} />
  <div class="col">
    <RibbonButton label="Couper" icon={Scissors} onclick={editor.cut} />
    <RibbonButton label="Copier" icon={Copy} onclick={editor.copy} />
  </div>
</RibbonGroup>

<RibbonGroup label="Police">
  <div class="col">
    <div class="row">
      <Select
        label="Police du texte"
        width="150px"
        options={fontLabels}
        bind:value={() => FONTS[editor.font].label, (label) => editor.run(setFont(fontByLabel(label)))}
      />
      <Select
        label="Taille du texte"
        width="52px"
        options={sizes}
        bind:value={() => String(editor.fontSize), (size) => editor.run(setFontSize(Number(size)))}
      />
    </div>
    <div class="row">
      <IconButton label="Gras (Ctrl+B)" {...mark('strong')}><b>G</b></IconButton>
      <IconButton label="Italique (Ctrl+I)" {...mark('em')}><i>I</i></IconButton>
      <IconButton label="Souligné (Ctrl+U)" {...mark('underline')}><u>S</u></IconButton>
      <IconButton label="Exposant" {...mark('superscript')}><Superscript {...icon} /></IconButton>
      <IconButton label="Indice" {...mark('subscript')}><Subscript {...icon} /></IconButton>
      <IconButton label="Petites capitales" {...mark('small_caps')}><SmallCaps {...icon} /></IconButton>
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="Paragraphe">
  <div class="col">
    <div class="row">
      <IconButton
        label="Liste à puces"
        pressed={editor.list === 'bullet_list'}
        onclick={() => editor.run(toggleList('bullet_list'))}><List {...icon} /></IconButton>
      <IconButton
        label="Liste numérotée"
        pressed={editor.list === 'ordered_list'}
        onclick={() => editor.run(toggleList('ordered_list'))}><ListOrdered {...icon} /></IconButton>
      <IconButton
        label="Citation"
        pressed={editor.style === 'quote'}
        onclick={() => editor.run(toggleQuote)}><Quote {...icon} /></IconButton>
    </div>
    <div class="row">
      <IconButton label="Aligner à gauche" {...align('left')}><AlignLeft {...icon} /></IconButton>
      <IconButton label="Centrer" {...align('center')}><AlignCenter {...icon} /></IconButton>
      <IconButton label="Justifier" {...align('justify')}><AlignJustify {...icon} /></IconButton>
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="Styles">
  {#each styles as { id, label } (id)}
    <button
      type="button"
      class="style {id}"
      aria-pressed={editor.style === id}
      onclick={() => editor.run(setStyle(id))}
    >
      {label}
    </button>
  {/each}
</RibbonGroup>

<RibbonGroup label="Insérer">
  <RibbonButton large label="Équation" icon={Sigma} onclick={editor.insertEquation} />
  <RibbonButton large label="Image" icon={Image} onclick={editor.insertImages} />
  <TableButton />
  <RibbonButton large label="Citer" icon={BookMarked} onclick={() => bibliography.open()} />
</RibbonGroup>

<RibbonGroup label="Édition">
  <div class="col">
    <RibbonButton label="Rechercher" icon={Search} onclick={searchPanel.find} />
    <RibbonButton label="Remplacer" icon={Replace} onclick={searchPanel.replace} />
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
  .heading1 {
    font-size: 17px;
    font-weight: 700;
  }
  .heading2 {
    font-size: 15px;
    font-weight: 700;
  }
  .quote {
    font-style: italic;
  }
</style>
