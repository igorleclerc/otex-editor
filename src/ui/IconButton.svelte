<script lang="ts">
  import type { Snippet } from 'svelte'

  interface Props {
    label: string
    pressed?: boolean
    onclick?: () => void
    children: Snippet
  }
  let { label, pressed, onclick, children }: Props = $props()
</script>

<button type="button" aria-label={label} title={label} aria-pressed={pressed} {onclick}>
  {@render children()}
</button>

<style>
  button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    width: var(--size-control);
    height: var(--size-control);
    flex: none;
  }
  button:hover {
    background: var(--bg-hover);
  }
  button:active,
  button[aria-pressed='true'] {
    background: var(--bg-pressed);
  }
</style>
