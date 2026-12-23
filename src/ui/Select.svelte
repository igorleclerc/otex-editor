<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import Icon from './icons/Icon.svelte'

  interface Props {
    label: string
    options: string[]
    value?: string
    width?: string
    large?: boolean
    /** Sans cadre, dans la barre d'état. */
    plain?: boolean
  }
  let { label, options, value = $bindable(options[0]), width = '100%', large = false, plain = false }: Props = $props()
</script>

<span class={["select", { large, plain }]} style:width>
  <select aria-label={t(label)} title={t(label)} bind:value>
    {#each options as option (option)}
      <option value={option}>{t(option)}</option>
    {/each}
  </select>
  <Icon name="chevron-down" size={12} />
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
  .plain select {
    border-color: transparent;
    background: none;
    color: inherit;
  }
  .plain select:hover {
    background: var(--bg-hover);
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
