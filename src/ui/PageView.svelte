<script lang="ts">
  import 'prosemirror-view/style/prosemirror.css'
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { chapterStarts } from '../editor/bands'
  import { SHEET_GAP, sheetTop } from '../editor/sheet'
  import { MAX_HEIGHT } from '../editor/image'
  import { pageNames } from '../editor/page-names'
  import { bandsDialog } from '../state/bands.svelte'
  import { settings } from '../state/settings.svelte'
  import { spelling } from '../state/spelling.svelte'
  import { titlePageWizard } from '../state/title-page.svelte'
  import { zoom } from '../state/zoom.svelte'
  import ContextMenu from './ContextMenu.svelte'
  import SearchPanel from './SearchPanel.svelte'
  import TitlePageView from './TitlePageView.svelte'
  import PageBands from './PageBands.svelte'

  const sheet = $derived(editor.sheet)
  const height = $derived(sheetTop(sheet, editor.layout.pages) - SHEET_GAP)
  const chapters = $derived(chapterStarts(editor.document, editor.pageOf))

  const names = $derived(pageNames(editor.document, editor.pageOf, editor.layout.pages))

  /** Un double clic dans la marge du haut ou du bas règle l'en-tête et le pied de page. */
  function editBands(event: MouseEvent & { currentTarget: HTMLElement }) {
    const y = ((event.clientY - event.currentTarget.getBoundingClientRect().top) * 100) / zoom.value
    const page = Math.floor(y / sheetTop(sheet, 1))
    const inSheet = y - sheetTop(sheet, page)
    const isInMargin = inSheet < sheet.top || (inSheet > sheet.height - sheet.bottom && inSheet < sheet.height)
    if (isInMargin && !editor.isTex && !(page === 0 && editor.titlePage)) bandsDialog.open()
  }

  $effect(() => {
    void [settings.spelling, spelling.words]
    editor.checkSpelling()
  })

  let menu: ContextMenu
  let area: HTMLElement
  let shown = zoom.value
  /** Le point du document au milieu de l'écran, qui doit y rester quand le grossissement change. */
  let middle = 0
  $effect.pre(() => {
    if (zoom.value !== shown) middle = (area.scrollTop + area.clientHeight / 2) / shown
  })
  $effect(() => {
    if (zoom.value !== shown) area.scrollTop = middle * zoom.value - area.clientHeight / 2
    shown = zoom.value
  })
</script>

<div class="view">
  <SearchPanel />
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <main bind:this={area} {@attach zoom.watch} oncontextmenu={(event) => menu.open(event)}>
    <div
      class="scaled"
      style:width="{(sheet.width * zoom.value) / 100}px"
      style:height="{(height * zoom.value) / 100}px"
    >
      <div
        class={['document', { dark: settings.isDark && settings.darkPage }]}
        role="presentation"
        ondblclick={editBands}
        style:transform="scale({zoom.value / 100})"
        style:--page-width="{sheet.width}px"
        style:--page-height="{sheet.height}px"
        style:--page-top="{sheet.top}px"
        style:--page-right="{sheet.right}px"
        style:--page-bottom="{sheet.bottom}px"
        style:--page-left="{sheet.left}px"
        style:--text-width="{sheet.textWidth}px"
        style:--max-image-height="{sheet.textHeight * MAX_HEIGHT}px"
        style:height="{height}px"
      >
        {#each { length: editor.layout.pages }, i (i)}
          <div class="sheet" style:top="{sheetTop(sheet, i)}px">
            {#if !(i === 0 && editor.titlePage) && !names[i]?.isBare}<PageBands page={i + 1} name={names[i]} {chapters} />{/if}
          </div>
        {/each}
        {#if editor.titlePage}
          <button type="button" class="title-page" aria-label={t('Modifier la page de garde')} onclick={titlePageWizard.open}>
            <TitlePageView page={editor.titlePage} font={editor.settings.font} language={editor.language} {sheet} samples={!editor.titlePage.fields.title} />
          </button>
        {/if}
        <div class="content" {@attach (element) => editor.mount(element)}></div>
      </div>
    </div>
  </main>
</div>
<ContextMenu bind:this={menu} />

<style>
  .view {
    position: relative;
    flex: 1;
    min-width: 0;
  }
  main {
    height: 100%;
    padding: var(--space-6);
    overflow: auto;
    scroll-padding: var(--space-6);
    background: var(--bg-canvas);
  }
  .document {
    /* Sauf réglage contraire, la page reste blanche en thème sombre : ses couleurs sont celles du thème clair. */
    --accent: var(--accent-light);
    /* Celle du PDF, quelle que soit la couleur de l'application. */
    --link: #1a5bbe;
    --ink-muted: #5c5c5c;
    --on-accent: #ffffff;
    --line-strong: #8a8a8a;
    --danger-text: #b3261e;
    --page-raised: #f3f3f3;
    --page-tint: #f7fafe;
    color-scheme: light;

    position: relative;
    /* Rien de la page ne passe devant l'aperçu, qui la recouvre. */
    isolation: isolate;
    width: var(--page-width);
    transform-origin: 0 0;
    color: var(--page-ink);
  }
  .document.dark {
    --page: #1e1e1e;
    --page-ink: #e0e0e0;
    --accent: var(--accent-dark);
    --link: #6aa5f5;
    --ink-muted: #ababab;
    --on-accent: var(--on-accent-dark);
    --line-strong: #7a7a7a;
    --danger-text: #ff6b5e;
    --page-raised: #2e2e2e;
    --page-tint: #1b2a3d;
    color-scheme: dark;
  }
  /*
   * Le LaTeX de l'auteur et la page de garde choisissent leurs propres couleurs, pensées pour le papier : on
   * les inverse en bloc, en gardant leur teinte. Leurs photos, inversées deux fois, restent intactes.
   */
  .document.dark :global(:is(.latex-block, .latex-inline) > .painted),
  .document.dark .title-page > :global(*) {
    --page: #e1e1e1;
    --page-ink: #1f1f1f;
    color: #1f1f1f;
    filter: invert(1) hue-rotate(180deg);
  }
  .document.dark :global(.painted:not(.image) img),
  .document.dark .title-page :global(img) {
    filter: invert(1) hue-rotate(180deg);
  }
  .scaled {
    margin: 0 auto;
  }
  /* La pagination mesure la page à 100 %. */
  .document:global(.unscaled) {
    transform: none !important;
  }
  .sheet {
    position: absolute;
    width: 100%;
    height: var(--page-height);
    background: var(--page);
    box-shadow: var(--shadow-page);
  }
  .title-page {
    position: absolute;
    top: 0;
    left: 0;
    z-index: 1;
    border-radius: 0;
  }
  .title-page:hover,
  .title-page:focus-visible {
    outline: 2px solid var(--accent);
  }
  .title-page:hover::after,
  .title-page:focus-visible::after {
    position: absolute;
    top: var(--space-4);
    left: 50%;
    padding: 0 var(--space-3);
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: #fff;
    font: 400 11px/20px var(--sans);
    transform: translateX(-50%);
    content: 'Cliquez pour modifier la page de garde';
  }
  .content {
    position: relative;
    height: 100%;
  }

  /* Contenu créé par ProseMirror. */
  .content :global {
    .ProseMirror {
      min-height: 100%;
      outline: none;
      cursor: text;
      /* `break-spaces`, posé par ProseMirror, décale les lignes justifiées. */
      white-space: pre-wrap;
      overflow-wrap: break-word;
      user-select: text;
      -webkit-user-select: text;
    }
    .ProseMirror > :first-child {
      margin-top: 0;
    }
    p {
      margin: 0 0 12px;
      text-align: justify;
    }
    p[data-align='left'] {
      text-align: left;
    }
    p[data-align='center'] {
      text-align: center;
    }
    h1 {
      margin: 40px 0 24px;
      font-size: 1.467em;
      line-height: 1.35;
    }
    h1[data-number]::before {
      display: block;
      margin-bottom: 4px;
      color: var(--ink-muted);
      font-size: 0.64em;
      font-weight: 400;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      content: attr(data-number);
    }
    h1.section {
      margin: 28px 0 12px;
    }
    h1.section[data-number]::before {
      display: inline;
      margin-right: 0.6em;
      color: inherit;
      font-size: 1em;
      font-weight: inherit;
      letter-spacing: 0;
    }
    h2,
    h3 {
      margin: 20px 0 8px;
      font-size: 1.133em;
      line-height: 1.4;
    }
    h3 {
      font-size: 1em;
    }
    h2[data-number]::before,
    h3[data-number]::before {
      margin-right: 0.6em;
      content: attr(data-number);
    }
    figure {
      margin: 20px 0;
      text-align: center;
    }
    figure img {
      display: block;
      width: min(var(--text-width) * var(--share), var(--max-image-height) / var(--ratio));
      max-width: 100%;
      margin: 0 auto;
      cursor: default;
    }
    figure[data-align='left'] {
      text-align: left;
    }
    figure[data-align='left'] img {
      margin-left: 0;
    }
    figure[data-align='right'] {
      text-align: right;
    }
    figure[data-align='right'] img {
      margin-right: 0;
    }
    .figure-row {
      display: grid;
      grid-template-rows: auto auto;
      grid-auto-columns: minmax(0, 1fr);
      grid-auto-flow: column;
      column-gap: 20px;
      margin: 20px 0;
    }
    /* Les légendes d'une rangée commencent à la même hauteur, comme dans le PDF. */
    .figure-row > figure {
      display: grid;
      grid-row: span 2;
      grid-template-rows: subgrid;
      margin: 0;
    }
    .figure-row img {
      align-self: end;
    }
    /* Le trait vertical remplace celui qui annonce un dépôt entre deux blocs. */
    .side-drop ~ .drop-line {
      display: none;
    }
    figure.drop-left,
    figure.drop-right {
      position: relative;
    }
    figure.drop-left::after,
    figure.drop-right::after {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 2px;
      background: var(--accent);
      content: '';
    }
    figure.drop-left::after {
      left: -11px;
    }
    figure.drop-right::after {
      right: -11px;
    }
    figure.ProseMirror-selectednode {
      outline: none;
    }
    figure.ProseMirror-selectednode img {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    figure.ProseMirror-selectednode ::selection {
      background: transparent;
    }
    figcaption {
      margin-top: 8px;
      font-size: 0.9em;
    }
    figcaption[data-number]::before {
      content: attr(data-number) ' — ';
    }
    figcaption.empty:not(.editing)::before {
      color: var(--ink-muted);
      content: 'Ajouter une légende';
    }
    figcaption.empty[data-number]:not(.editing)::before {
      content: attr(data-number) ' — Ajouter une légende';
    }
    blockquote {
      margin: 0 0 12px;
      padding: 0 32px;
    }
    ul,
    ol {
      margin: 0 0 12px;
      padding-left: 28px;
    }
    /* ProseMirror en fait un repère de placement ; les notes doivent se placer par rapport à la page. */
    li {
      position: static;
    }
    li > p {
      margin-bottom: 4px;
    }
    li > ul,
    li > ol {
      margin-bottom: 4px;
    }
    sup,
    sub {
      font-size: 0.7em;
      line-height: 0;
    }
    .equation {
      display: grid;
      /* L'équation reste centrée sur la page, sauf si elle doit laisser la place à son numéro. */
      grid-template-columns: minmax(0, 1fr) auto minmax(max-content, 1fr);
      align-items: baseline;
      margin: 16px 0;
      cursor: default;
    }
    .equation[data-align='left'] {
      grid-template-columns: 0 auto minmax(max-content, 1fr);
    }
    .equation .formula {
      grid-column: 2;
      white-space: nowrap;
    }
    .equation[data-number]::after {
      grid-column: 3;
      justify-self: end;
      margin-left: 12px;
      content: attr(data-number);
    }
    .equation.ProseMirror-selectednode {
      position: relative;
      border-radius: var(--radius-md);
      outline: 2px solid var(--accent);
      outline-offset: 6px;
      background: var(--page-tint);
      box-shadow: 0 0 0 6px var(--page-tint);
    }
    .equation.ProseMirror-selectednode::before {
      position: absolute;
      top: -17px;
      left: 4px;
      padding: 0 4px;
      border-radius: var(--radius-sm);
      background: var(--accent);
      color: var(--on-accent);
      font: 400 11px/18px var(--sans);
      content: 'Équation';
    }
    .ML__text {
      font-family: inherit;
    }
    /* Dans un titre aussi, LaTeX écrit les équations en maigre. */
    .inline-equation {
      font-weight: 400;
      cursor: default;
    }
    .inline-equation.ProseMirror-selectednode {
      border-radius: var(--radius-sm);
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    a {
      color: var(--link);
      cursor: text;
      text-decoration: none;
    }
    .mistake {
      text-decoration: underline wavy var(--danger) 1px;
      text-decoration-skip-ink: none;
      text-underline-offset: 2px;
    }
    .match {
      background: #ffe08a;
      color: #1f1f1f;
    }
    .match.current {
      background: #ff9f43;
    }
    .citation,
    .cross-reference {
      cursor: default;
    }
    .citation.missing,
    .cross-reference.missing {
      color: var(--danger-text);
    }
    .citation.ProseMirror-selectednode,
    .cross-reference.ProseMirror-selectednode {
      border-radius: var(--radius-sm);
      outline: 2px solid var(--accent);
      outline-offset: 1px;
    }
    .reference {
      margin: 0 0 12px;
      text-align: justify;
      cursor: default;
    }
    .hanging .reference {
      padding-left: 32px;
      text-indent: -32px;
    }
    .numbered .reference {
      padding-left: var(--label-width);
      text-indent: 0;
    }
    .reference .number {
      float: left;
      margin-left: calc(-1 * var(--label-width));
    }
    .bibliography.empty::before {
      display: block;
      margin-bottom: 12px;
      color: var(--ink-muted);
      content: 'Les sources citées apparaîtront ici.';
    }
    .bibliography.ProseMirror-selectednode {
      border-radius: var(--radius-md);
      outline: 2px solid var(--accent);
      outline-offset: 6px;
    }
    .contents {
      margin: 0 0 12px;
      cursor: default;
    }
    /* Un titre long passe à la ligne sous son début, et jamais sous le numéro de page. */
    .contents-entry {
      --indent: 0em;
      --number: 2.8em;

      position: relative;
      padding: 0 2.55em 0 calc(var(--indent) + var(--number));
      text-indent: calc(-1 * var(--number));
    }
    .contents-entry[data-level='1'] {
      --number: 1.6em;

      margin-top: 6px;
      font-weight: bold;
    }
    .contents-entry[data-level='2'] {
      --indent: 1.6em;
      --number: 2.4em;
    }
    .contents-entry[data-level='3'] {
      --indent: 4em;
      --number: 3.2em;
    }
    .contents-entry .number {
      display: inline-block;
      min-width: var(--number);
      text-indent: 0;
    }
    .contents-entry .page {
      position: absolute;
      right: 0;
      bottom: 0;
      text-indent: 0;
    }
    /* Les points de conduite passent sous le titre, qui les cache. */
    .contents-entry .title {
      position: relative;
      z-index: 1;
      margin-right: -0.3em;
      padding-right: 0.3em;
      background: var(--page);
    }
    .contents-entry:not([data-level='1'])::after {
      position: absolute;
      right: 1.8em;
      bottom: 0;
      left: calc(var(--indent) + var(--number));
      display: flex;
      justify-content: flex-end;
      overflow: hidden;
      text-indent: 0;
      white-space: pre;
      content: '. . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . . ';
    }
    .contents.empty::before {
      color: var(--ink-muted);
      content: 'Les titres du document apparaîtront ici.';
    }
    .contents.empty[data-kind='figures']::before {
      content: 'Les images numérotées apparaîtront ici.';
    }
    .contents.empty[data-kind='tables']::before {
      content: 'Les tableaux numérotés apparaîtront ici.';
    }
    .contents.ProseMirror-selectednode {
      border-radius: var(--radius-md);
      outline: 2px solid var(--accent);
      outline-offset: 6px;
    }
    .ProseMirror {
      counter-reset: footnote;
    }
    .footnote {
      counter-increment: footnote;
    }
    .footnote-mark {
      cursor: pointer;
    }
    .footnote-mark::before {
      font-weight: 400;
      font-size: 0.7em;
      line-height: 0;
      vertical-align: super;
      content: counter(footnote);
    }
    .footnote.ProseMirror-selectednode {
      outline: none;
    }
    .footnote.ProseMirror-selectednode .footnote-mark {
      border-radius: var(--radius-sm);
      outline: 2px solid var(--accent);
    }
    /* La pagination règle la hauteur où se place la note, en bas de la feuille. */
    .footnote-body {
      position: absolute;
      left: var(--page-left);
      width: var(--text-width);
      padding-left: 22px;
      font-weight: 400;
      font-style: normal;
      font-variant-caps: normal;
      font-size: var(--note-size);
      line-height: 1.3;
      text-align: justify;
      cursor: text;
    }
    .footnote-body::before {
      position: absolute;
      left: 0;
      content: counter(footnote) '.';
    }
    .footnote-body.first::after {
      position: absolute;
      top: -7px;
      left: 0;
      width: 40%;
      border-top: 1px solid;
      content: '';
    }
    .footnote-body.empty {
      min-height: 1.3em;
    }
    /* Vide laissé entre deux feuilles ; sa hauteur est calculée par la pagination. */
    .table-figure {
      margin: 20px 0;
    }
    .table-figure.ProseMirror-selectednode {
      outline: 2px solid var(--accent);
      outline-offset: 2px;
    }
    .table-figure figcaption {
      margin: 0 0 8px;
      text-align: center;
    }
    table {
      width: var(--table-width);
      margin: 0 auto;
      border-collapse: collapse;
      table-layout: fixed;
    }
    td {
      position: relative;
      padding: 4px 8px;
      vertical-align: top;
    }
    td[data-align='center'] {
      text-align: center;
    }
    td[data-align='right'] {
      text-align: right;
    }
    [data-header='true'] tr:first-child td {
      font-weight: bold;
    }
    [data-borders='rules'] table {
      border-top: 1.5px solid;
      border-bottom: 1.5px solid;
    }
    [data-borders='rules'][data-header='true'] tr:first-child {
      border-bottom: 1px solid;
    }
    [data-borders='grid'] tr:not(.page-spacer) td {
      border: 1px solid;
    }
    /* Repère à l'écran seulement : sans bordures, on ne verrait pas les cellules. */
    [data-borders='rules'] tr:not(.page-spacer) td,
    [data-borders='none'] tr:not(.page-spacer) td {
      box-shadow: inset 0 0 0 0.5px rgb(0 0 0 / 14%);
    }
    td.selectedCell::after {
      position: absolute;
      inset: 0;
      background: var(--accent);
      content: '';
      opacity: 0.15;
      pointer-events: none;
    }
    .on-column-border,
    .on-column-border td {
      cursor: col-resize;
    }
    tr.page-spacer {
      display: table-row;
    }
    tr.page-spacer td {
      padding: 0;
    }
    .page-spacer {
      display: block;
      /* Sans hauteur, il laisserait se confondre les marges qui l'entourent, et sa mesure serait fausse. */
      min-height: 1px;
      user-select: none;
      -webkit-user-select: none;
      pointer-events: none;
    }
    &.measuring .page-spacer {
      display: none;
    }
    /* Loin de l'écran : ni dessiné, ni remis en page. Voir `far-blocks.ts`. */
    .far {
      content-visibility: auto;
    }
    .part-edge {
      position: relative;
      height: 0;
      user-select: none;
    }
    .part-edge span {
      position: absolute;
      top: 2px;
      left: calc(100% + 12px);
      max-width: calc(var(--page-right) - 20px);
      overflow: hidden;
      color: #8a8a8a;
      font: 400 10px/14px var(--sans);
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .part-edge:first-child + * {
      margin-top: 0 !important;
    }
    .page-break {
      height: 16px;
      margin: 0 0 12px;
      border-radius: var(--radius-sm);
      background: linear-gradient(var(--line-strong), var(--line-strong)) center / 100% 1px no-repeat;
      color: transparent;
      font: 400 11px/16px var(--sans);
      text-align: center;
      user-select: none;
      -webkit-user-select: none;
      cursor: default;
    }
    .page-break.ProseMirror-selectednode {
      outline: 2px solid var(--accent);
    }
    .small-caps {
      font-variant-caps: small-caps;
    }
    .latex-block {
      margin: 0 0 12px;
    }
    /* Un passage LaTeX, mis en forme comme dans le PDF. */
    .latex-block > .painted {
      display: none;
      cursor: pointer;
    }
    .latex-block > .painted:hover {
      border-radius: var(--radius-sm);
      outline: 1px solid var(--line-strong);
      outline-offset: 4px;
    }
    .latex-block.drawn.ProseMirror-selectednode {
      outline: 2px solid var(--accent);
      outline-offset: 4px;
    }
    .latex-block.drawn > .painted {
      display: flow-root;
    }
    .latex-block.drawn:has(> .painted:empty) {
      margin: 0;
    }
    .painted.image img {
      display: block;
      width: 100%;
    }
    .painted > .full-page,
    .latex-block.drawn > .painted.full-page {
      display: flex;
      flex-direction: column;
      min-height: var(--text-height);
    }
    .painted div.fill,
    .painted span.fill {
      flex: 1;
    }
    .painted .filled {
      display: flex;
      align-items: baseline;
    }
    .painted .fill.rule {
      border-bottom: 0.5px solid;
    }
    .painted .fill.dots {
      border-bottom: 1px dotted;
    }
    .painted .par {
      text-align: justify;
    }
    .painted .box {
      display: inline-block;
      max-width: 100%;
      box-sizing: border-box;
      text-indent: 0;
    }
    .painted .box > .par {
      text-align: inherit;
    }
    .painted .spaced {
      margin: 10px 0;
    }
    .painted .float {
      margin: 20px 0;
    }
    .painted > :is(.spaced, .float):first-child {
      margin-top: 0;
    }
    .painted > :is(.spaced, .float):last-child {
      margin-bottom: 0;
    }
    .painted .quote {
      padding: 0 32px;
    }
    .painted span.rule {
      display: inline-block;
    }
    .painted .rule-line {
      border-top: 0.5px solid;
    }
    .painted figcaption {
      margin: 8px 0;
      font-size: 0.9em;
      text-align: center;
    }
    .painted img {
      display: inline-block;
      max-width: 100%;
      vertical-align: baseline;
    }
    .painted table {
      display: inline-table;
      width: auto;
      max-width: 100%;
      line-height: calc(1.2 * var(--stretch, 1));
      table-layout: auto;
      vertical-align: middle;
    }
    .painted td {
      --row: var(--row-line, 1.2);

      box-sizing: content-box;
      padding: 0 7.5px;
      line-height: var(--row);
      vertical-align: top;
      box-shadow: none;
    }
    /* `\\arraystretch` agrandit la première ligne de chaque cellule. */
    .painted tr:not(.sizes) td {
      padding-top: calc(0.7em * var(--row) * (var(--stretch, 1) - 1) + var(--space-above, 0px));
      padding-bottom: calc(0.3em * var(--row) * (var(--stretch, 1) - 1) + var(--space-below, 0px));
    }
    .painted .sizes td {
      height: 0;
      padding-block: 0;
      line-height: 0;
    }
    .painted .box-body {
      padding: 8px 14px;
    }
    .painted .box-title {
      padding: 4px 14px;
    }
    .painted .framed-box {
      margin: 10px 0;
      border: 1px solid;
      overflow: hidden;
    }
    .painted pre {
      margin: 8px 0;
      font: 400 0.85em/1.35 var(--mono);
      text-align: left;
      white-space: pre-wrap;
    }
    .painted .unknown-source {
      font-weight: bold;
    }
    .painted .chip,
    .painted .sketch {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      box-sizing: border-box;
      border-radius: var(--radius-sm);
      background: var(--page-raised);
      color: var(--ink-muted);
      font: 400 12px/18px var(--sans);
    }
    .painted .chip {
      padding: 4px 10px;
    }
    .painted .sketch {
      width: 100%;
      min-height: 180px;
    }
    .painted .sketch::before {
      content: 'Schéma en préparation…';
    }
    .failed .painted .sketch::before {
      content: "LaTeX n'a pas pu dessiner ce schéma";
    }
    .refused .painted .sketch::before {
      content: 'Schéma non dessiné : ses commandes ne sont pas autorisées';
    }
    .latex-inline > .painted {
      cursor: pointer;
    }
    .latex-inline > input {
      display: none;
    }
    .latex-inline.editing > .painted {
      display: none;
    }
    .latex-inline.editing > input {
      display: inline-block;
    }
    .latex-inline.ProseMirror-selectednode {
      border-radius: var(--radius-sm);
      outline: 2px solid var(--accent);
    }
    .latex-block.drawn > pre {
      display: none;
    }
    pre[data-latex-code] {
      position: relative;
      margin: 0;
      padding: 8px 56px 8px 12px;
      border-radius: var(--radius-sm);
      background: var(--page-raised);
      color: var(--page-ink);
      font: 400 12px/1.5 var(--mono);
      text-align: left;
      white-space: pre-wrap;
      overflow-wrap: anywhere;
    }
    pre[data-latex-code]::after {
      content: 'LaTeX';
      position: absolute;
      top: 8px;
      right: 12px;
      color: var(--ink-muted);
      font: 400 11px/18px var(--sans);
    }
    .latex-inline input {
      max-width: 100%;
      padding: 1px 4px;
      border: 0;
      border-radius: var(--radius-sm);
      background: var(--page-raised);
      color: var(--page-ink);
      font: 400 12px/1.4 var(--mono);
      box-sizing: border-box;
    }
    .latex-inline input:focus-visible {
      outline: 2px solid var(--accent);
    }

    /* Un fichier `.tex` écrit ailleurs garde sa mise en page : `page-layout.ts` donne les mesures. */
    .ProseMirror.laid-out {
      --row-line: var(--text-line);

      hyphens: auto;
      -webkit-hyphens: auto;
      /* LaTeX resserre un peu les mots d'une ligne pour en faire tenir un de plus ; le navigateur ne sait que les écarter. */
      word-spacing: -0.07em;
    }
    .laid-out > p,
    .laid-out > blockquote > p {
      margin-bottom: var(--par-skip);
    }
    .laid-out > p:not([data-align='center'], [data-align='left']) {
      text-indent: var(--par-indent);
    }
    .laid-out > :is(h1, h2, h3) + p:not([data-align='center'], [data-align='left']) {
      text-indent: var(--first-indent);
    }
    .laid-out :is(h1, h2, h3) {
      hyphens: manual;
      -webkit-hyphens: manual;
    }
    .ProseMirror.laid-out h1 {
      margin: var(--h1-before) 0 var(--h1-after);
      font-size: var(--h1-size);
      font-style: var(--h1-style);
      font-variant-caps: var(--h1-caps);
      font-weight: var(--h1-weight);
      line-height: var(--h1-line);
    }
    .ProseMirror.laid-out h1:not(.section) {
      margin-top: 0;
      padding-top: var(--h1-before);
    }
    .ProseMirror.laid-out h1[data-number]::before {
      margin: 0 0 var(--h1-number-after);
      color: inherit;
      font-size: var(--h1-number-size);
      font-weight: inherit;
      letter-spacing: 0;
      line-height: var(--h1-number-line);
      text-transform: none;
    }
    .ProseMirror.laid-out h1.section[data-number]::before {
      margin: 0 var(--h1-gap) 0 0;
      font-size: 1em;
      line-height: inherit;
    }
    .ProseMirror.laid-out h2 {
      margin: var(--h2-before) 0 var(--h2-after);
      font-size: var(--h2-size);
      font-style: var(--h2-style);
      font-variant-caps: var(--h2-caps);
      font-weight: var(--h2-weight);
      line-height: var(--h2-line);
    }
    .ProseMirror.laid-out h3 {
      margin: var(--h3-before) 0 var(--h3-after);
      font-size: var(--h3-size);
      font-style: var(--h3-style);
      font-variant-caps: var(--h3-caps);
      font-weight: var(--h3-weight);
      line-height: var(--h3-line);
    }
    .laid-out h2[data-number]::before {
      margin-right: var(--h2-gap);
    }
    .laid-out h3[data-number]::before {
      margin-right: var(--h3-gap);
    }
    /* Entre deux titres qui se suivent, LaTeX ne garde que l'espace du premier. */
    .ProseMirror.laid-out > :is(h1, h2, h3) + :is(h1, h2, h3) {
      margin-top: 0;
    }
    .ProseMirror.laid-out > :first-child {
      margin-top: 0 !important;
    }
    .laid-out > ul,
    .laid-out > blockquote > ul {
      margin: var(--bullets-before) 0 var(--bullets-after);
      padding-left: var(--bullets-indent-1);
      list-style-type: var(--bullets-marker-1);
    }
    .laid-out > ol,
    .laid-out > blockquote > ol {
      margin: var(--numbers-before) 0 var(--numbers-after);
      padding-left: var(--numbers-indent-1);
    }
    .laid-out li ul {
      margin: var(--bullets-between) 0;
      padding-left: var(--bullets-indent-2);
      list-style-type: var(--bullets-marker-2);
    }
    .laid-out li ol {
      margin: var(--numbers-between) 0;
      padding-left: var(--numbers-indent-2);
    }
    .laid-out li > p {
      margin-bottom: 0;
    }
    .laid-out ul > li + li,
    .laid-out ul > li > p + p {
      margin-top: var(--bullets-between);
    }
    .laid-out ol > li + li,
    .laid-out ol > li > p + p {
      margin-top: var(--numbers-between);
    }
    .laid-out .equation {
      margin: var(--equation-skip) 0;
    }
    .laid-out > :is(figure, .figure-row, .table-figure) {
      --row-line: var(--float-line);

      margin: var(--float-before) 0 var(--float-after);
      line-height: var(--float-line);
    }
    .laid-out > :is(figure, .figure-row, .table-figure):has(> figcaption:last-child) {
      margin-bottom: var(--caption-after);
    }
    .laid-out figcaption,
    .laid-out .table-figure figcaption {
      margin: var(--caption-above) 0 var(--caption-below);
      font-size: var(--caption-size);
      line-height: var(--caption-line);
    }
    .laid-out figcaption[data-number]::before {
      font-variant-caps: var(--caption-caps);
      font-weight: var(--caption-weight);
      content: attr(data-number) var(--caption-end);
    }
    .laid-out figcaption.empty[data-number]:not(.editing)::before {
      content: attr(data-number) var(--caption-end) 'Ajouter une légende';
    }
    .laid-out .latex-block {
      margin-bottom: var(--par-skip);
    }
    .laid-out .painted .float {
      --row-line: var(--float-line);

      margin: var(--float-before) 0 var(--float-after);
      line-height: var(--float-line);
    }
    .laid-out .latex-block:has(> .painted > .float:first-child) {
      margin-top: var(--float-before);
    }
    .laid-out .latex-block:has(> .painted > .float:last-child) {
      margin-bottom: var(--float-after);
    }
    .laid-out .latex-block:has(> .painted > .float:last-child > figcaption:last-child) {
      margin-bottom: var(--caption-after);
    }
    .laid-out .painted .spaced {
      margin: var(--numbers-before) 0 var(--numbers-after);
    }
    .laid-out .latex-block:has(> .painted > .spaced:first-child) {
      margin-top: var(--numbers-before);
    }
    .laid-out .latex-block:has(> .painted > .spaced:last-child) {
      margin-bottom: var(--numbers-after);
    }
    .laid-out > .table-figure,
    .laid-out .painted .float:has(> figcaption:first-child),
    .laid-out .latex-block:has(> .painted > .float:first-child > figcaption:first-child) {
      margin-top: var(--caption-first-before);
    }
    .laid-out .table-figure figcaption:first-child,
    .laid-out .painted .float > figcaption:first-child {
      margin: 0 0 var(--caption-first-below);
    }
    .laid-out .painted > .float:first-child,
    .laid-out .painted > .spaced:first-child {
      margin-top: 0;
    }
    .laid-out .painted > .float:last-child,
    .laid-out .painted > .spaced:last-child {
      margin-bottom: 0;
    }
    .laid-out .painted .par + .par {
      margin-top: var(--par-skip);
    }
    .laid-out .painted .box .par + .par,
    .laid-out .painted td .par + .par {
      margin-top: 0;
    }
    .laid-out .contents-entry[data-level='1'] {
      margin-top: 1em;
    }
    .laid-out .reference {
      margin-bottom: var(--reference-skip);
    }
    .laid-out .hanging .reference {
      padding-left: var(--reference-indent);
      text-indent: calc(-1 * var(--reference-indent));
    }
    .laid-out .footnote-body {
      padding-left: 0;
      line-height: var(--note-line);
      text-indent: var(--note-indent);
    }
    .laid-out .footnote-body::before {
      position: static;
      content: counter(footnote) '. ';
    }
    .laid-out.raised-notes .footnote-body::before {
      font-size: 0.7em;
      line-height: 0;
      vertical-align: super;
      content: counter(footnote);
    }
    .laid-out .footnote-body.first::after {
      top: -4px;
    }
  }
</style>
