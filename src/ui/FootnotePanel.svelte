<script lang="ts">
  import { editor } from '../editor/editor.svelte'
  import { deleteFootnote, leaveFootnote } from '../editor/footnote'
</script>

<h2>Note de bas de page</h2>
<button type="button" class="action" onclick={() => editor.run(leaveFootnote)}>Revenir au texte</button>
<button type="button" class="action" onclick={() => editor.run(deleteFootnote)}>Supprimer la note</button>
<p>Entrée revient aussi au texte. Les notes se numérotent toutes seules, dans l'ordre du document.</p>
