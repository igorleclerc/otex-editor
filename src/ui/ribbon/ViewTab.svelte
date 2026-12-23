<script lang="ts">
  import { settings } from '../../state/settings.svelte'
  import { ui } from '../../state/ui.svelte'
  import { zoom } from '../../state/zoom.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
</script>

<RibbonGroup label="Disposition">
  <RibbonButton large label="Document" icon="file" pressed={!ui.previewOpen} onclick={ui.closePreview} />
  <RibbonButton large label="Aperçu PDF" icon="eye" pressed={ui.previewOpen} onclick={ui.openPreview} />
</RibbonGroup>

<RibbonGroup label="Panneaux">
  <div class="col">
    <RibbonButton
      label="Plan du document"
      icon="panel-left"
      pressed={ui.outlineOpen}
      onclick={() => (ui.outlineOpen = !ui.outlineOpen)}
    />
    <RibbonButton
      label="Propriétés"
      icon="panel-right"
      pressed={ui.sidePanelOpen}
      onclick={() => (ui.sidePanelOpen = !ui.sidePanelOpen)}
    />
    <RibbonButton
      label="Barre d'état"
      icon="panel-bottom"
      pressed={ui.statusBarOpen}
      onclick={() => (ui.statusBarOpen = !ui.statusBarOpen)}
    />
  </div>
</RibbonGroup>

<RibbonGroup label="Zoom">
  <div class="col">
    <RibbonButton label="Zoom avant" icon="zoom-in" onclick={zoom.in} />
    <RibbonButton label="Zoom arrière" icon="zoom-out" onclick={zoom.out} />
  </div>
  <div class="col">
    <RibbonButton label="Pleine page" icon="file" onclick={zoom.fitPage} />
    <RibbonButton label="Largeur de page" icon="move-horizontal" onclick={zoom.fitWidth} />
  </div>
</RibbonGroup>

<RibbonGroup label="Thème">
  <RibbonButton large label="Clair" icon="sun" pressed={!settings.isDark} onclick={() => settings.set({ theme: 'light' })} />
  <RibbonButton large label="Sombre" icon="moon" pressed={settings.isDark} onclick={() => settings.set({ theme: 'dark' })} />
</RibbonGroup>
