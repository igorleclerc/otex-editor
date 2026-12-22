<script lang="ts">
  import { bibliography } from '../state/bibliography.svelte'
  import CitationStyle from './CitationStyle.svelte'
</script>

<h2>Liste des références</h2>
<div class="field">
  Style de citation
  <CitationStyle large />
</div>
<button type="button" class="action" onclick={() => bibliography.open()}>Gérer les sources…</button>
<p>Cette liste contient les sources citées dans le texte, dans l'ordre du style. Elle se met à jour toute seule.</p>
