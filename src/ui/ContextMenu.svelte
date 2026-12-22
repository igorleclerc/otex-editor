<script lang="ts">
  import { tick } from 'svelte'
  import { editor } from '../editor/editor.svelte'
  import MenuPopup from './MenuPopup.svelte'
  import { contextItems, type MenuEntry } from './menus'

  let place: HTMLElement | undefined = $state()
  let menu = $state.raw<{ x: number; y: number; items: MenuEntry[] } | null>(null)

  /** Ouvre le menu du clic droit sur la page. */
  export async function open(event: MouseEvent) {
    event.preventDefault()
    if (!(event.target instanceof Element) || !event.target.closest('.ProseMirror')) return
    editor.selectAt(event)
    // Les panneaux et le menu lisent la sélection qui vient de changer.
    menu = null
    await tick()
    menu = { x: event.clientX, y: event.clientY, items: contextItems() }
    await tick()
    if (!place) return
    const { width, height } = place.getBoundingClientRect()
    place.style.left = `${Math.min(event.clientX, innerWidth - width - 8)}px`
    place.style.top = `${Math.max(8, Math.min(event.clientY, innerHeight - height - 8))}px`
  }
</script>

<svelte:window
  onpointerdown={(event) => {
    if (menu && !place?.contains(event.target as Node)) menu = null
  }}
  onwheel={() => (menu = null)}
  onblur={() => (menu = null)}
/>

{#if menu}
  <div class="place" bind:this={place} style:left="{menu.x}px" style:top="{menu.y}px">
    <MenuPopup
      label="Actions"
      items={menu.items}
      onchoose={({ action }) => {
        menu = null
        action()
      }}
      onclose={() => {
        menu = null
        editor.focus()
      }}
    />
  </div>
{/if}

<style>
  .place {
    position: fixed;
    z-index: 30;
  }
</style>
