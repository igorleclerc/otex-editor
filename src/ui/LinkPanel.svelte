<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { removeLink } from '../editor/link'
  import { isMac } from './platform'

  const { href }: { href: string } = $props()
</script>

<h2>{t('Lien')}</h2>
<div class="address">{href.replace(/^mailto:/, '')}</div>
<button type="button" class="action" onclick={() => editor.openLink(href)}>{t('Ouvrir le lien')}</button>
<button type="button" class="action" onclick={editor.editLink}>{t('Modifier…')}</button>
<button type="button" class="action" onclick={() => editor.run(removeLink)}>{t('Retirer le lien')}</button>
<p>{t("{key} et clic sur un lien l'ouvrent aussi. Dans le PDF, un simple clic suffit.", { key: isMac ? 'Cmd' : 'Ctrl' })}</p>

<style>
  .address {
    overflow-wrap: anywhere;
    user-select: text;
    -webkit-user-select: text;
  }
</style>
