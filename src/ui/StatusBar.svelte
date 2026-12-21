<script lang="ts">
  import { editor } from '../editor/editor.svelte'
  import { pdf } from '../state/pdf.svelte'
  import PdfStatus from './PdfStatus.svelte'

  const count = new Intl.NumberFormat('fr-FR')
</script>

<footer>
  <span>Page {editor.layout.page} sur {editor.layout.pages}</span>
  <span>{count.format(editor.words)} {editor.words > 1 ? 'mots' : 'mot'}</span>
  <span>Français</span>
  <div class="compile">
    {#if pdf.compiling || pdf.exported || pdf.status === 'error'}<PdfStatus />{/if}
  </div>
  <span>100 %</span>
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
</style>
