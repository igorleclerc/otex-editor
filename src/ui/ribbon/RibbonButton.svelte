<script lang="ts">
  import type LucideIcon from '@lucide/svelte/icons/file'

  interface Props {
    label: string
    icon: typeof LucideIcon
    /** Grand bouton : icône de 28px avec le libellé dessous. */
    large?: boolean
    pressed?: boolean
    onclick?: () => void
  }
  let { label, icon: Icon, large = false, pressed, onclick }: Props = $props()
</script>

<button type="button" class={{ large }} aria-pressed={pressed} {onclick}>
  <Icon size={large ? 28 : 16} strokeWidth={large ? 1.3 : 1.5} aria-hidden="true" />
  <span>{label}</span>
</button>

<style>
  button {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--size-control);
    padding: 0 6px;
    font: var(--ui-label);
    white-space: nowrap;
  }
  button.large {
    flex-direction: column;
    gap: var(--space-1);
    height: auto;
    padding: var(--space-2) 6px;
  }
  button:hover {
    background: var(--bg-hover);
  }
  button:active,
  button[aria-pressed='true'] {
    background: var(--bg-pressed);
  }
</style>
