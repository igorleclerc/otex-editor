<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { setContentsDepth } from '../editor/contents'
  import { editor } from '../editor/editor.svelte'
  import type { ListKind } from '../editor/outline'
  import Select from './Select.svelte'

  let { contents }: { contents: { kind: ListKind; depth: number } } = $props()

  const depths = ['Titres 1', 'Titres 1 et 2', 'Titres 1, 2 et 3']
  const texts: Record<ListKind, { title: string; content: string }> = {
    headings: { title: 'Table des matières', content: 'les titres du document' },
    figures: { title: 'Table des figures', content: 'les images numérotées' },
    tables: { title: 'Liste des tableaux', content: 'les tableaux numérotés' },
  }
  const { title, content } = $derived(texts[contents.kind])
</script>

<h2>{t(title)}</h2>
{#if contents.kind === 'headings'}
  <div class="field">
    {t('Contenu')}
    <Select
      label="Contenu"
      large
      options={depths}
      bind:value={() => depths[contents.depth - 1], (label) => editor.run(setContentsDepth(depths.indexOf(label) + 1))}
    />
  </div>
{/if}
<p>{t("Cette liste contient {content}. Elle se met à jour toute seule. Un double clic sur une ligne mène à l'endroit correspondant.", { content: t(content) })}</p>
<p class="more">{t("À l'écran, les numéros de page sont une estimation. Ceux du PDF sont toujours exacts.")}</p>
