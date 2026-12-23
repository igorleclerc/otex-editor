<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { Snippet } from 'svelte'
  import { withKeys } from './platform'

  interface Props {
    label: string
    pressed?: boolean
    disabled?: boolean
    onclick?: () => void
    children: Snippet
  }
  let { label, pressed, disabled, onclick, children }: Props = $props()
</script>

<button type="button" aria-label={withKeys(t(label))} title={withKeys(t(label))} aria-pressed={pressed} {disabled} {onclick}>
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
  button:disabled {
    opacity: 0.4;
  }
  button:hover:enabled {
    background: var(--bg-hover);
  }
  button:active:enabled,
  button[aria-pressed='true'] {
    background: var(--bg-pressed);
  }
</style>
