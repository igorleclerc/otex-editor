<script lang="ts">
  import { tick } from 'svelte'
  import { editor } from '../editor/editor.svelte'
  import MenuPopup from './MenuPopup.svelte'
  import { spelling } from '../state/spelling.svelte'
  import { contextItems, spellingItems, type MenuEntry } from './menus'

  let place: HTMLElement | undefined = $state()
  let menu = $state.raw<{ x: number; y: number; items: MenuEntry[] } | null>(null)

  /** Le temps laissé aux suggestions pour que le menu s'ouvre déjà complet. */
  const PATIENCE = 200
  let clicks = 0

  /** Ouvre le menu du clic droit sur la page. */
  export async function open(event: MouseEvent) {
    event.preventDefault()
    if (!(event.target instanceof Element) || !event.target.closest('.ProseMirror')) return
    editor.selectAt(event)
    // Les panneaux et le menu lisent la sélection qui vient de changer.
    menu = null
    await tick()
    const click = ++clicks
    const { mistake } = editor
    if (!mistake) return show(event, contextItems())
    const suggestions = spelling.suggest(mistake.text, mistake.language).catch(() => [])
    const waited = await Promise.race([suggestions, new Promise<null>((resolve) => setTimeout(resolve, PATIENCE, null))])
    if (click !== clicks) return
    await show(event, [...spellingItems(mistake, waited), ...contextItems()])
    if (waited) return
    const found = await suggestions
    if (click === clicks && menu) await show(event, [...spellingItems(mistake, found), ...contextItems()])
  }

  async function show(event: MouseEvent, items: MenuEntry[]) {
    // Le mot à corriger reste visible au-dessus du menu.
    const top = event.clientY + (editor.mistake ? 14 : 0)
    menu = { x: event.clientX, y: top, items }
    await tick()
    if (!place) return
    const { width, height } = place.getBoundingClientRect()
    place.style.left = `${Math.min(event.clientX, innerWidth - width - 8)}px`
    place.style.top = `${Math.max(8, Math.min(top, innerHeight - height - 8))}px`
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
