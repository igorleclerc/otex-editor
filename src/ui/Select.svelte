<script lang="ts">
  import ChevronDown from '@lucide/svelte/icons/chevron-down'

  interface Props {
    label: string
    options: string[]
    value?: string
    width?: string
    large?: boolean
  }
  let { label, options, value = $bindable(options[0]), width = '100%', large = false }: Props = $props()
</script>

<span class={["select", { large }]} style:width>
  <select aria-label={label} title={label} bind:value>
    {#each options as option (option)}
      <option>{option}</option>
    {/each}
  </select>
  <ChevronDown size={12} strokeWidth={1.5} aria-hidden="true" />
</span>

<style>
  .select {
    position: relative;
    display: inline-flex;
    align-items: center;
    height: var(--size-control);
    font: var(--ui-label);
  }
  .select.large {
    height: var(--size-control-lg);
  }
  select {
    appearance: none;
    width: 100%;
    height: 100%;
    padding: 0 20px 0 6px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    text-overflow: ellipsis;
  }
  .large select {
    padding-left: var(--space-3);
  }
  .select :global(svg) {
    position: absolute;
    right: 6px;
    pointer-events: none;
  }
</style>
