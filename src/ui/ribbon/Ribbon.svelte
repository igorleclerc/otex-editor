<script lang="ts">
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
  let active = $state<keyof typeof contents>('home')
  const Content = $derived(contents[active])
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
  bind:active
/>
<div class="ribbon" role="tabpanel" id="ribbon-panel" aria-labelledby="ribbon-tab-{active}">
  <Content />
</div>

<style>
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
