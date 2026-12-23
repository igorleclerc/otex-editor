<script lang="ts">
  import { t } from '../../i18n/index.svelte'

  interface Props {
    label: string
    checked: boolean
    onchange: (checked: boolean) => void
  }
  const { label, checked, onchange }: Props = $props()
</script>

<input type="checkbox" role="switch" aria-label={t(label)} {checked} onchange={(event) => onchange(event.currentTarget.checked)} />

<style>
  input {
    position: relative;
    flex: none;
    width: 32px;
    height: 18px;
    margin: 0;
    appearance: none;
    -webkit-appearance: none;
    border: 1px solid var(--line-strong);
    border-radius: 9px;
    background: var(--bg-raised);
    transition: background 120ms;
  }
  input::before {
    position: absolute;
    top: 2px;
    left: 2px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: var(--line-strong);
    content: '';
    transition: transform 120ms;
  }
  input:checked {
    border-color: var(--accent);
    background: var(--accent);
  }
  input:checked::before {
    background: var(--on-accent);
    transform: translateX(14px);
  }
  @media (prefers-reduced-motion: reduce) {
    input,
    input::before {
      transition: none;
    }
  }
</style>
