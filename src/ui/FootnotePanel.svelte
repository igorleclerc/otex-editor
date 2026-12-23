<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { deleteFootnote, leaveFootnote } from '../editor/footnote'
</script>

<h2>{t('Note de bas de page')}</h2>
<button type="button" class="action" onclick={() => editor.run(leaveFootnote)}>{t('Revenir au texte')}</button>
<button type="button" class="action" onclick={() => editor.run(deleteFootnote)}>{t('Supprimer la note')}</button>
<p>{t("Entrée revient aussi au texte. Les notes se numérotent toutes seules, dans l'ordre du document.")}</p>
