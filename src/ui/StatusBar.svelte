<script lang="ts">
  import { editor } from '../editor/editor.svelte'
  import { pdf } from '../state/pdf.svelte'
  import Minus from '@lucide/svelte/icons/minus'
  import Plus from '@lucide/svelte/icons/plus'
  import { zoom } from '../state/zoom.svelte'
  import IconButton from './IconButton.svelte'
  import { withKeys } from './platform'
  import PdfStatus from './PdfStatus.svelte'

  const icon = { size: 14, strokeWidth: 1.5 }
  const count = new Intl.NumberFormat('fr-FR')
</script>

<footer>
  <span>Page {editor.layout.page} sur {editor.layout.pages}</span>
  <span>{count.format(editor.words)} {editor.words > 1 ? 'mots' : 'mot'}</span>
  <span>Français</span>
  <div class="compile">
    {#if pdf.compiling || pdf.exported || pdf.status === 'error'}<PdfStatus />{/if}
  </div>
  <div class="zoom" role="group" aria-label="Zoom">
    <IconButton label="Zoom arrière (Ctrl+-)" disabled={!zoom.canZoomOut} onclick={zoom.out}><Minus {...icon} /></IconButton>
    <button type="button" title={withKeys('Revenir à 100 % (Ctrl+0)')} onclick={zoom.reset}>{zoom.value} %</button>
    <IconButton label="Zoom avant (Ctrl++)" disabled={!zoom.canZoomIn} onclick={zoom.in}><Plus {...icon} /></IconButton>
  </div>
</footer>

<style>
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-5);
    height: var(--size-statusbar);
    padding: 0 var(--space-4);
    border-top: 1px solid var(--line);
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  .compile {
    margin-left: auto;
  }
  .zoom {
    display: flex;
    align-items: center;
  }
  .zoom > button {
    min-width: 48px;
    height: var(--size-control);
    text-align: center;
  }
  .zoom > button:hover {
    background: var(--bg-hover);
  }
</style>
