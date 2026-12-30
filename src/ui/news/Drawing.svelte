<script module lang="ts">
  export type DrawingName = 'print' | 'template'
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
  {:else if name === 'template'}
    <rect class="sheet" x="26" y="38" width="66" height="92" />
    <rect class="accent" x="26" y="38" width="66" height="10" />
    <path class="ink-line" d="M36 62h30" />
    <path class="lines" d="M36 74h46M36 84h46M36 94h46M36 104h28" />
    <path class="accent-line" d="M104 84h26m-7-7 7 7-7 7" />
    <rect class="ui" x="142" y="18" width="136" height="134" rx="6" />
    <g transform="translate(154 30)">
      <rect class="sheet" width="50" height="46" />
      <path class="lines" d="M8 12h34M8 22h34M8 32h20" />
      <rect class="sheet" x="62" width="50" height="46" />
      <path class="lines" d="M77 16h20M72 30h30" />
      <rect class="sheet" y="58" width="50" height="46" />
      <rect class="accent" y="58" width="50" height="6" />
      <path class="ink-line" d="M8 74h18" />
      <path class="lines" d="M8 84h34M8 94h22" />
      <rect class="accent-frame" x="-4" y="54" width="58" height="54" rx="3" />
    </g>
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
  .accent-line,
  .accent-frame {
    fill: none;
    stroke: var(--accent);
    stroke-width: 2;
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
