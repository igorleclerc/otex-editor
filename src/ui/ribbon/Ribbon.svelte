<script lang="ts">
  import Icon from '../icons/Icon.svelte'
  import { t } from '../../i18n/index.svelte'
  import { ui } from '../../state/ui.svelte'
  import Tabs from '../Tabs.svelte'
  import HomeTab from './HomeTab.svelte'
  import InsertTab from './InsertTab.svelte'
  import LayoutTab from './LayoutTab.svelte'
  import ReferencesTab from './ReferencesTab.svelte'
  import ViewTab from './ViewTab.svelte'

  const contents = {
    home: HomeTab,
    insert: InsertTab,
    references: ReferencesTab,
    layout: LayoutTab,
    view: ViewTab,
  }
  const Content = $derived(contents[ui.ribbonTab])
</script>

<Tabs
  label="Ruban"
  prefix="ribbon"
  height="var(--size-ribbon-tabs)"
  tabs={[
    { id: 'home', label: 'Accueil' },
    { id: 'insert', label: 'Insertion' },
    { id: 'references', label: 'Références' },
    { id: 'layout', label: 'Mise en page' },
    { id: 'view', label: 'Affichage' },
  ]}
  bind:active={() => ui.ribbonTab, (tab) => ui.showRibbonTab(tab)}
>
  {#snippet end()}
    <button
      type="button"
      class="preview"
      aria-pressed={ui.previewOpen}
      onclick={ui.previewOpen ? ui.closePreview : ui.openPreview}
    >
      <Icon name="eye" size={16} />
      {t('Aperçu PDF')}
    </button>
  {/snippet}
</Tabs>
<div class="ribbon" role="tabpanel" id="ribbon-panel" aria-labelledby="ribbon-tab-{ui.ribbonTab}">
  <Content />
</div>

<style>
  .preview {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--size-control);
    padding: 0 var(--space-3);
    font: var(--ui-label);
  }
  .preview:hover {
    background: var(--bg-hover);
  }
  .preview[aria-pressed='true'] {
    background: var(--bg-pressed);
  }
  .ribbon {
    display: flex;
    flex: none;
    height: var(--size-ribbon);
    padding-top: 6px;
    overflow: hidden;
    border-top: 1px solid var(--line);
    border-bottom: 1px solid var(--line);
    background: var(--bg-panel);
  }
</style>
