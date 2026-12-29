<script module lang="ts">
  export type DrawingName = 'print'
</script>

<script lang="ts">
  /** Les mêmes dessins que la feuille de route du site (`docs/.vitepress/theme/roadmap/Drawing.vue`). */
  const { name }: { name: DrawingName } = $props()
</script>

<svg viewBox="0 0 300 170" aria-hidden="true">
  {#if name === 'print'}
    <rect class="sheet" x="108" y="18" width="84" height="50" />
    <rect class="ui" x="78" y="54" width="144" height="62" rx="6" />
    <circle class="accent" cx="206" cy="70" r="3.5" />
    <path class="slot" d="M96 92H204" />
    <rect class="sheet" x="104" y="92" width="92" height="64" />
    <path class="ink-line" d="M116 105h38" />
    <path class="lines" d="M116 117h68M116 127h68M116 137h68M116 147h44" />
  {/if}
</svg>

<style>
  svg {
    flex: none;
    width: 216px;
    height: 122px;
    border-radius: var(--radius-lg);
    background: var(--bg-chrome);
  }
  path {
    fill: none;
  }
  .ui {
    fill: var(--bg-raised);
    stroke: var(--line-strong);
  }
  .slot {
    stroke: var(--line-strong);
    stroke-width: 3;
  }
  .accent {
    fill: var(--accent);
  }
  /* La page reste blanche dans les deux thèmes. */
  .sheet {
    fill: var(--page);
    stroke: #c8cacf;
  }
  .lines {
    stroke: #d5d7dc;
    stroke-width: 4;
  }
  .ink-line {
    stroke: #55585f;
    stroke-width: 5;
  }
</style>
