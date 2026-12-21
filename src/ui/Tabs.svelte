<script lang="ts" generics="Id extends string">
  interface Props {
    label: string
    tabs: { id: Id; label: string }[]
    active: Id
    /** Préfixe des identifiants : le panneau associé est `<prefix>-panel`. */
    prefix: string
    height: string
    padding?: string
  }
  let { label, tabs, active = $bindable(), prefix, height, padding = 'var(--space-4)' }: Props = $props()

  let list: HTMLDivElement

  function onkeydown(event: KeyboardEvent) {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[event.key]
    if (!step) return
    event.preventDefault()
    const index = tabs.findIndex((tab) => tab.id === active)
    const next = (index + step + tabs.length) % tabs.length
    active = tabs[next].id
    list.querySelectorAll('button')[next].focus()
  }
</script>

<div class="tabs" role="tablist" tabindex="-1" aria-label={label} bind:this={list} {onkeydown} style:height>
  {#each tabs as tab (tab.id)}
    <button
      type="button"
      role="tab"
      id="{prefix}-tab-{tab.id}"
      aria-selected={tab.id === active}
      aria-controls="{prefix}-panel"
      tabindex={tab.id === active ? 0 : -1}
      style:padding="0 {padding}"
      onclick={() => (active = tab.id)}
    >
      {tab.label}
    </button>
  {/each}
</div>

<style>
  .tabs {
    display: flex;
    flex: none;
    gap: var(--space-2);
    padding: 0 var(--space-3);
  }
  button {
    height: 100%;
    border-radius: var(--radius-md) var(--radius-md) 0 0;
  }
  button:hover {
    background: var(--bg-hover);
  }
  button[aria-selected='true'] {
    color: var(--accent);
    font-weight: 600;
    box-shadow: inset 0 -2px 0 var(--accent);
  }
</style>
