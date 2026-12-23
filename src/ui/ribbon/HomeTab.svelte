<script lang="ts">
  import { t } from '../../i18n/index.svelte'
  import Icon from '../icons/Icon.svelte'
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
    { id: 'quote', label: 'Citation##quote' },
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
  <RibbonButton large label="Coller" icon="clipboard-paste" onclick={editor.paste} />
  <div class="col">
    <RibbonButton label="Couper" icon="scissors" onclick={editor.cut} />
    <RibbonButton label="Copier" icon="copy" onclick={editor.copy} />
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
      <IconButton label="Gras (Ctrl+B)" {...mark('strong')}><b>{t('G')}</b></IconButton>
      <IconButton label="Italique (Ctrl+I)" {...mark('em')}><i>I</i></IconButton>
      <IconButton label="Souligné (Ctrl+U)" {...mark('underline')}><u>{t('S')}</u></IconButton>
      <IconButton label="Exposant" {...mark('superscript')}><Icon name="superscript" size={16} /></IconButton>
      <IconButton label="Indice" {...mark('subscript')}><Icon name="subscript" size={16} /></IconButton>
      <IconButton label="Petites capitales" {...mark('small_caps')}><Icon name="a-large-small" size={16} /></IconButton>
    </div>
  </div>
</RibbonGroup>

<RibbonGroup label="Paragraphe">
  <div class="col">
    <div class="row">
      <IconButton
        label="Liste à puces"
        pressed={editor.list === 'bullet_list'}
        onclick={() => editor.run(toggleList('bullet_list'))}><Icon name="list" size={16} /></IconButton>
      <IconButton
        label="Liste numérotée"
        pressed={editor.list === 'ordered_list'}
        onclick={() => editor.run(toggleList('ordered_list'))}><Icon name="list-ordered" size={16} /></IconButton>
      <IconButton
        label="Citation##quote"
        pressed={editor.style === 'quote'}
        onclick={() => editor.run(toggleQuote)}><Icon name="text-quote" size={16} /></IconButton>
    </div>
    <div class="row">
      <IconButton label="Aligner à gauche" {...align('left')}><Icon name="text-align-start" size={16} /></IconButton>
      <IconButton label="Centrer" {...align('center')}><Icon name="text-align-center" size={16} /></IconButton>
      <IconButton label="Justifier" {...align('justify')}><Icon name="text-align-justify" size={16} /></IconButton>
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
      {t(label)}
    </button>
  {/each}
</RibbonGroup>

<RibbonGroup label="Insérer">
  <RibbonButton large label="Équation" icon="sigma" onclick={editor.insertEquation} />
  <RibbonButton large label="Image" icon="image" onclick={editor.insertImages} />
  <TableButton />
  <RibbonButton large label="Citer" icon="book-marked" onclick={() => bibliography.open()} />
</RibbonGroup>

<RibbonGroup label="Édition##menu">
  <div class="col">
    <RibbonButton label="Rechercher##find" icon="search" onclick={searchPanel.find} />
    <RibbonButton label="Remplacer" icon="replace" onclick={searchPanel.replace} />
  </div>
</RibbonGroup>

<style>
  .style {
    min-width: 76px;
    padding: 0 var(--space-3);
    white-space: nowrap;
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
