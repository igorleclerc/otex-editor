<script lang="ts">
  import { bibliography } from '../state/bibliography.svelte'
</script>

<h2>Liste des références</h2>
<button type="button" class="action" onclick={() => bibliography.open()}>Gérer les sources…</button>
<p>Cette liste contient les sources citées dans le texte, dans l'ordre du style APA 7. Elle se met à jour toute seule.</p>
