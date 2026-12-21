<script lang="ts">
  import CodeXml from '@lucide/svelte/icons/code-xml'
  import Columns from '@lucide/svelte/icons/columns-2'
  import Eye from '@lucide/svelte/icons/eye'
  import File from '@lucide/svelte/icons/file'
  import Focus from '@lucide/svelte/icons/maximize'
  import Moon from '@lucide/svelte/icons/moon'
  import MoveHorizontal from '@lucide/svelte/icons/move-horizontal'
  import PanelBottom from '@lucide/svelte/icons/panel-bottom'
  import PanelLeft from '@lucide/svelte/icons/panel-left'
  import PanelRight from '@lucide/svelte/icons/panel-right'
  import Sun from '@lucide/svelte/icons/sun'
  import ZoomIn from '@lucide/svelte/icons/zoom-in'
  import ZoomOut from '@lucide/svelte/icons/zoom-out'
  import { ui } from '../../state/ui.svelte'
  import RibbonButton from './RibbonButton.svelte'
  import RibbonGroup from './RibbonGroup.svelte'
</script>

<RibbonGroup label="Disposition">
  <RibbonButton large label="Page seule" icon={File} pressed={!ui.sidePanelOpen} onclick={() => (ui.sidePanelOpen = false)} />
  <RibbonButton
    large
    label="Page + aperçu PDF"
    icon={Columns}
    pressed={ui.sidePanelOpen && ui.sideTab === 'preview'}
    onclick={() => ui.showSidePanel('preview')}
  />
  <RibbonButton large label="Aperçu seul" icon={Eye} />
</RibbonGroup>

<RibbonGroup label="Panneaux">
  <div class="col">
    <RibbonButton
      label="Plan du document"
      icon={PanelLeft}
      pressed={ui.outlineOpen}
      onclick={() => (ui.outlineOpen = !ui.outlineOpen)}
    />
    <RibbonButton
      label="Propriétés"
      icon={PanelRight}
      pressed={ui.sidePanelOpen && ui.sideTab === 'properties'}
      onclick={() => ui.showSidePanel('properties')}
    />
    <RibbonButton
      label="Barre d'état"
      icon={PanelBottom}
      pressed={ui.statusBarOpen}
      onclick={() => (ui.statusBarOpen = !ui.statusBarOpen)}
    />
  </div>
</RibbonGroup>

<RibbonGroup label="Zoom">
  <div class="col">
    <RibbonButton label="Zoom avant" icon={ZoomIn} />
    <RibbonButton label="Zoom arrière" icon={ZoomOut} />
  </div>
  <div class="col">
    <RibbonButton label="Pleine page" icon={File} />
    <RibbonButton label="Largeur de page" icon={MoveHorizontal} />
  </div>
</RibbonGroup>

<RibbonGroup label="Thème">
  <RibbonButton large label="Clair" icon={Sun} pressed={ui.theme === 'light'} onclick={() => ui.setTheme('light')} />
  <RibbonButton large label="Sombre" icon={Moon} pressed={ui.theme === 'dark'} onclick={() => ui.setTheme('dark')} />
  <RibbonButton large label="Mode concentration" icon={Focus} />
</RibbonGroup>

<RibbonGroup label="Avancé">
  <RibbonButton large label="Code LaTeX" icon={CodeXml} />
</RibbonGroup>
