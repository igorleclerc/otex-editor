<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { bibliography } from '../state/bibliography.svelte'
  import CitationStyle from './CitationStyle.svelte'
</script>

<h2>{t('Liste des références')}</h2>
<div class="field">
  {t('Style de citation')}
  <CitationStyle large />
</div>
<button type="button" class="action" onclick={() => bibliography.open()}>{t('Gérer les sources…')}</button>
<p>{t("Cette liste contient les sources citées dans le texte, dans l'ordre du style. Elle se met à jour toute seule.")}</p>
