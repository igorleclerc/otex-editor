<script lang="ts">
  import { ui } from './state/ui.svelte'
  import MenuBar from './ui/MenuBar.svelte'
  import Outline from './ui/Outline.svelte'
  import PageView from './ui/PageView.svelte'
  import Ribbon from './ui/ribbon/Ribbon.svelte'
  import SidePanel from './ui/SidePanel.svelte'
  import StatusBar from './ui/StatusBar.svelte'
  import TitleBar from './ui/TitleBar.svelte'
</script>

<div class="app">
  <TitleBar />
  <MenuBar />
  <Ribbon />
  <div class="body">
    {#if ui.outlineOpen}<Outline />{/if}
    <PageView />
    {#if ui.sidePanelOpen}<SidePanel />{/if}
  </div>
  {#if ui.statusBarOpen}<StatusBar />{/if}
</div>

<style>
  .app {
    display: flex;
    flex-direction: column;
    height: 100%;
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
</style>
