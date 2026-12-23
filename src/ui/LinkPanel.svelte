<script lang="ts">
  import { editor } from '../editor/editor.svelte'
  import { removeLink } from '../editor/link'
  import { isMac } from './platform'

  const { href }: { href: string } = $props()
</script>

<h2>Lien</h2>
<div class="address">{href.replace(/^mailto:/, '')}</div>
<button type="button" class="action" onclick={() => editor.openLink(href)}>Ouvrir le lien</button>
<button type="button" class="action" onclick={editor.editLink}>Modifier…</button>
<button type="button" class="action" onclick={() => editor.run(removeLink)}>Retirer le lien</button>
<p>{isMac ? 'Cmd' : 'Ctrl'} et clic sur un lien l'ouvrent aussi. Dans le PDF, un simple clic suffit.</p>

<style>
  .address {
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
</style>
