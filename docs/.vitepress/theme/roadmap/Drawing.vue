<script setup lang="ts">
import { computed } from 'vue'
import { useData } from 'vitepress'

defineProps<{ name: string }>()

const words = {
  en: {
    news: "What's new",
    newsLines: ['Print', 'Your own templates', 'Faster long documents'],
    mine: 'My report',
    heading: 'Results',
    merged: 'Measurements',
    cells: ['12.4', '11.8', '15.2', '16.'],
    before: 'Before',
    after: 'After',
    theorem: 'Theorem 1.',
    statement: 'In a right triangle,',
    proof: 'Proof.',
    screen: 'OTex',
    file: 'report',
    commits: ['Add the results', 'Fix the references', 'First version'],
    request: 'Make it shorter',
    plugin: 'Plugin',
  },
  fr: {
    news: 'Nouveautés',
    newsLines: ['Impression', 'Vos propres modèles', 'Documents longs, plus vite'],
    mine: 'Mon rapport',
    heading: 'Résultats',
    merged: 'Mesures',
    cells: ['12,4', '11,8', '15,2', '16,'],
    before: 'Avant',
    after: 'Après',
    theorem: 'Théorème 1.',
    statement: 'Triangle rectangle :',
    proof: 'Preuve.',
    screen: 'OTex',
    file: 'rapport',
    commits: ['Ajout des résultats', 'Sources corrigées', 'Première version'],
    request: 'Raccourcis ce passage',
    plugin: 'Extension',
  },
}
const { lang } = useData()
const t = computed(() => words[lang.value === 'fr' ? 'fr' : 'en'])
</script>

<!-- Le texte placé sous chaque dessin dit la même chose : les lecteurs d'écran passent le dessin. -->
<template>
  <svg class="roadmap-drawing" viewBox="0 0 300 170" aria-hidden="true">
    <g v-if="name === 'print'">
      <rect class="sheet" x="108" y="18" width="84" height="50" />
      <rect class="ui" x="78" y="54" width="144" height="62" rx="6" />
      <circle class="accent" cx="206" cy="70" r="3.5" />
      <path class="slot" d="M96 92H204" />
      <rect class="sheet" x="104" y="92" width="92" height="64" />
      <path class="ink-line" d="M116 105h38" />
      <path class="lines" d="M116 117h68M116 127h68M116 137h68M116 147h44" />
    </g>

    <g v-else-if="name === 'news'">
      <rect class="ui" x="46" y="20" width="208" height="130" rx="6" />
      <text class="ui-title" x="64" y="48">{{ t.news }}</text>
      <rect class="accent-soft" x="202" y="34" width="36" height="20" rx="4" />
      <text class="accent-text" x="220" y="48" text-anchor="middle">0.2</text>
      <path class="ui-line" d="M46 64H254" />
      <g v-for="(line, i) in t.newsLines" :key="line">
        <path class="accent-line" :d="`M65 ${84 + i * 24}l4 4 7-8`" />
        <text class="ui-text" x="86" :y="88 + i * 24">{{ line }}</text>
      </g>
    </g>

    <g v-else-if="name === 'template'">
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
        <text class="ui-text" x="62" y="80">{{ t.mine.split(' ')[0] }}</text>
        <text class="ui-text" x="62" y="94">{{ t.mine.split(' ')[1] }}</text>
      </g>
    </g>

    <g v-else-if="name === 'speed'">
      <g v-for="i in 7" :key="i" :transform="`translate(${12 + i * 22} ${50 - i * 4})`">
        <rect class="sheet" width="76" height="102" />
        <path class="ink-line" d="M10 14h30" />
        <path class="lines" d="M10 26h56M10 36h56M10 46h56M10 56h56M10 66h56M10 76h56M10 86h34" />
      </g>
      <rect class="ui" x="196" y="132" width="78" height="24" rx="4" />
      <text class="ui-text" x="235" y="148" text-anchor="middle">312 / 312</text>
    </g>

    <g v-else-if="name === 'code'">
      <rect class="sheet" x="18" y="20" width="112" height="130" />
      <text class="page-title" x="30" y="44">1 {{ t.heading }}</text>
      <path class="lines" d="M30 58h88M30 68h62" />
      <rect class="accent-paper" x="26" y="80" width="96" height="28" />
      <text class="page-math" x="74" y="99" text-anchor="middle">E = mc²</text>
      <path class="lines" d="M30 122h88M30 132h48" />
      <path class="accent-line" d="M136 94h18m-5-5 5 5-5 5m-8-10-5 5 5 5" />
      <rect class="ui" x="160" y="20" width="122" height="130" rx="4" />
      <text class="code" x="170" y="42"><tspan class="code-word">\section</tspan>{{ '{' + t.heading + '}' }}</text>
      <path class="ui-lines" d="M170 57h98M170 67h70" />
      <rect class="accent-soft" x="161" y="76" width="120" height="40" />
      <text class="code" x="170" y="88"><tspan class="code-word">\begin</tspan>{equation}</text>
      <text class="code" x="178" y="100">E = mc^2</text>
      <text class="code" x="170" y="112"><tspan class="code-word">\end</tspan>{equation}</text>
      <path class="ui-lines" d="M170 128h98M170 138h54" />
    </g>

    <g v-else-if="name === 'table'">
      <rect class="sheet" x="30" y="20" width="240" height="130" />
      <rect class="cell-head" x="46" y="38" width="208" height="47" />
      <path class="cells" d="M46 38H254V132H46ZM112 38V132M112 62H254M183 62V132M46 85H254M46 108H254" />
      <text class="page-text strong" x="183" y="54" text-anchor="middle">{{ t.merged }}</text>
      <text class="page-text" x="147" y="78" text-anchor="middle">{{ t.before }}</text>
      <text class="page-text" x="218" y="78" text-anchor="middle">{{ t.after }}</text>
      <text class="page-text" x="79" y="101" text-anchor="middle">A</text>
      <text class="page-text" x="79" y="124" text-anchor="middle">B</text>
      <text class="page-text" x="147" y="101" text-anchor="middle">{{ t.cells[0] }}</text>
      <text class="page-text" x="147" y="124" text-anchor="middle">{{ t.cells[1] }}</text>
      <text class="page-text" x="218" y="124" text-anchor="middle">{{ t.cells[2] }}</text>
      <rect class="accent-cell" x="183" y="85" width="71" height="23" />
      <text class="page-text" x="216" y="101" text-anchor="middle">{{ t.cells[3] }}</text>
      <path class="caret" d="M226 90v13" />
    </g>

    <g v-else-if="name === 'theorem'">
      <rect class="sheet" x="36" y="16" width="228" height="138" />
      <rect class="accent-paper" x="50" y="30" width="200" height="60" />
      <path class="accent-bar" d="M51.5 30v60" />
      <text class="page-text" x="62" y="49"><tspan class="strong">{{ t.theorem }}</tspan>&#160;<tspan class="italic">{{ t.statement }}</tspan></text>
      <text class="page-math" x="150" y="76" text-anchor="middle">a² + b² = c²</text>
      <text class="page-text italic" x="62" y="112">{{ t.proof }}</text>
      <path class="lines" d="M108 108h130M62 122h176M62 136h120" />
      <rect class="qed" x="229" y="131" width="9" height="9" />
    </g>

    <g v-else-if="name === 'figure'">
      <g v-for="(label, i) in [t.screen, 'PDF']" :key="label" :transform="`translate(${44 + i * 122} 14)`">
        <rect class="sheet" width="90" height="118" />
        <rect class="accent-paper" x="12" y="12" width="66" height="42" />
        <path class="accent-line" d="M18 46l14-14 12 8 26-20" />
        <path class="ink-line" d="M28 62h34" />
        <path class="lines" d="M12 76h66M12 86h66M12 96h66M12 106h40" />
        <text class="ui-text" x="45" y="138" text-anchor="middle">{{ label }}</text>
      </g>
      <path class="accent-line" d="M143 68h14M143 76h14" />
    </g>

    <g v-else-if="name === 'zotero'">
      <rect class="ui" x="18" y="24" width="122" height="122" rx="6" />
      <text class="ui-title" x="30" y="46">Zotero</text>
      <path class="ui-line" d="M18 56H140" />
      <rect class="accent-soft" x="19" y="81" width="120" height="25" />
      <text class="ui-text" x="30" y="73">Knuth, 1984</text>
      <text class="ui-text" x="30" y="98">Shannon, 1948</text>
      <text class="ui-text" x="30" y="123">Turing, 1936</text>
      <path class="accent-line" d="M146 93h24m-7-7 7 7-7 7" />
      <rect class="sheet" x="180" y="20" width="102" height="130" />
      <path class="ink-line" d="M192 36h44" />
      <path class="lines" d="M192 50h78M192 60h78M192 70h50" />
      <rect class="accent-paper" x="189" y="82" width="84" height="20" />
      <text class="page-text accent-ink" x="231" y="96" text-anchor="middle">(Shannon, 1948)</text>
      <path class="lines" d="M192 116h78M192 126h78M192 136h36" />
    </g>

    <g v-else-if="name === 'word'">
      <g v-for="(end, i) in ['.tex', '.docx']" :key="end" :transform="`translate(${42 + i * 126} 16)`">
        <rect class="sheet" width="90" height="116" />
        <path class="ink-line" d="M12 16h40" />
        <path class="lines" d="M12 30h66M12 40h66M12 50h44" />
        <rect class="figure" x="22" y="60" width="46" height="24" />
        <path class="lines" d="M12 96h66M12 106h36" />
        <text class="ui-text" x="45" y="136" text-anchor="middle">{{ t.file }}<tspan :class="{ 'accent-text': i }">{{ end }}</tspan></text>
      </g>
      <path class="accent-line" d="M140 74h20m-7-7 7 7-7 7" />
    </g>

    <g v-else-if="name === 'linux'">
      <g v-for="(system, i) in ['Mac', 'Windows', 'Linux']" :key="system" :transform="`translate(${16 + i * 92} 40)`">
        <rect class="ui" width="84" height="66" rx="5" />
        <path class="ui-line" d="M0 14H84" />
        <g v-if="i === 0" class="muted"><circle cx="8" cy="7" r="2" /><circle cx="15" cy="7" r="2" /><circle cx="22" cy="7" r="2" /></g>
        <path v-else-if="i === 1" class="window-buttons" d="M58 7h5M67 4.5h5v5h-5zM75 4.5l5 5m0-5-5 5" />
        <circle v-else class="accent" cx="76" cy="7" r="2.5" />
        <rect class="sheet" x="26" y="22" width="32" height="38" />
        <path class="lines thin" d="M31 30h14M31 37h22M31 43h22M31 49h22" />
        <rect v-if="i === 2" class="accent-frame" x="-3" y="-3" width="90" height="72" rx="7" />
        <text :class="i === 2 ? 'accent-text' : 'ui-text'" x="42" y="88" text-anchor="middle">{{ system }}</text>
      </g>
    </g>

    <g v-else-if="name === 'github'">
      <rect class="sheet" x="22" y="32" width="72" height="94" />
      <path class="ink-line" d="M32 46h30" />
      <path class="lines" d="M32 60h52M32 70h52M32 80h52M32 90h52M32 100h28" />
      <text class="ui-text" x="58" y="144" text-anchor="middle">{{ t.file }}.tex</text>
      <path class="accent-line" d="M102 79h24m-7-7 7 7-7 7" />
      <rect class="ui" x="138" y="24" width="144" height="122" rx="6" />
      <text class="ui-title" x="152" y="46">GitHub</text>
      <path class="ui-line" d="M138 56H282" />
      <path class="ui-line" d="M156 76V126" />
      <circle class="accent" cx="156" cy="76" r="5" />
      <circle class="commit" cx="156" cy="101" r="4" />
      <circle class="commit" cx="156" cy="126" r="4" />
      <text v-for="(commit, i) in t.commits" :key="commit" class="ui-text" x="170" :y="80 + i * 25">{{ commit }}</text>
    </g>

    <g v-else-if="name === 'ai'">
      <rect class="sheet" x="24" y="16" width="150" height="138" />
      <path class="ink-line" d="M38 34h56" />
      <path class="lines" d="M38 50h122M38 60h84" />
      <rect class="accent-paper" x="32" y="70" width="134" height="40" />
      <path class="accent-lines" d="M38 80h122M38 90h122M38 100h70" />
      <path class="lines" d="M38 124h122M38 134h92" />
      <rect class="ui" x="138" y="62" width="142" height="72" rx="6" />
      <text class="ui-text" x="150" y="82">{{ t.request }}</text>
      <path class="ui-line" d="M138 92H280" />
      <path class="accent-lines" d="M150 106h104M150 118h56" />
      <path class="accent-line" d="M258 117l4 4 7-8" />
    </g>

    <g v-else-if="name === 'plugins'">
      <rect class="ui" x="24" y="22" width="252" height="126" rx="6" />
      <path class="ui-line" d="M24 74H276M92 32V64M156 32V64" />
      <g class="tool">
        <rect x="36" y="34" width="18" height="18" rx="3" />
        <rect x="62" y="34" width="18" height="18" rx="3" />
        <rect x="102" y="34" width="18" height="18" rx="3" />
        <rect x="128" y="34" width="18" height="18" rx="3" />
      </g>
      <path class="ui-lines thin" d="M44 61h28M110 61h28" />
      <rect class="accent-soft" x="166" y="28" width="98" height="40" rx="4" />
      <rect class="accent-frame dashed" x="166" y="28" width="98" height="40" rx="4" />
      <path class="accent-line" d="M182 42v12M176 48h12" />
      <text class="accent-text" x="198" y="52">{{ t.plugin }}</text>
      <path class="sheet" d="M98 148V86H202V148" />
      <path class="ink-line" d="M112 100h40" />
      <path class="lines" d="M112 114h76M112 124h76M112 134h50" />
    </g>
  </svg>
</template>

<style scoped>
.roadmap-drawing {
  display: block;
  width: 100%;
  border-radius: 6px;
  background: var(--vp-c-bg-soft);
}
text {
  font: 400 11px var(--vp-font-family-base);
}
path {
  fill: none;
}

/* La fenêtre suit le thème du site. */
.ui {
  fill: var(--vp-c-bg);
  stroke: var(--vp-c-border);
}
.ui-line {
  stroke: var(--vp-c-divider);
}
.ui-lines {
  stroke: var(--vp-c-divider);
  stroke-width: 4;
}
.ui-text {
  fill: var(--vp-c-text-2);
}
.ui-title {
  fill: var(--vp-c-text-1);
  font-size: 13px;
  font-weight: 600;
}
.tool,
.muted {
  fill: var(--vp-c-divider);
}
.slot {
  stroke: var(--vp-c-text-3);
  stroke-width: 3;
}
.window-buttons {
  stroke: var(--vp-c-text-3);
}
.commit {
  fill: var(--vp-c-bg);
  stroke: var(--vp-c-text-3);
  stroke-width: 2;
}
.code {
  fill: var(--vp-c-text-1);
  font: 400 9px var(--vp-font-family-mono);
}
.code-word,
.accent-text {
  fill: var(--vp-c-brand-1);
}
.accent-text {
  font-weight: 600;
}
.accent {
  fill: var(--vp-c-brand-3);
}
.accent-soft {
  fill: var(--vp-c-brand-soft);
}
.accent-line,
.accent-frame {
  fill: none;
  stroke: var(--vp-c-brand-1);
  stroke-width: 2;
}
.accent-frame {
  stroke-width: 1.5;
}
.dashed {
  stroke-dasharray: 4 3;
}

/* La page reste blanche dans les deux thèmes, comme dans l'application. */
.sheet {
  fill: #fff;
  stroke: #c8cacf;
}
.lines {
  stroke: #d5d7dc;
  stroke-width: 4;
}
.thin {
  stroke-width: 2.5;
}
.ink-line {
  stroke: #55585f;
  stroke-width: 5;
}
.accent-lines {
  stroke: #8fb3e8;
  stroke-width: 4;
}
.accent-paper {
  fill: #dde8f8;
}
.accent-bar {
  stroke: #1a5bbe;
  stroke-width: 3;
}
.figure {
  fill: #e6e7ea;
}
.page-text,
.page-title,
.page-math {
  fill: #26282c;
  font-family: 'Latin Modern Roman', 'Times New Roman', Times, serif;
}
.page-title {
  font-size: 13px;
  font-weight: 700;
}
.page-math {
  font-size: 15px;
  font-style: italic;
}
.strong {
  font-weight: 700;
}
.italic {
  font-style: italic;
}
.accent-ink {
  fill: #1a5bbe;
}
.cell-head {
  fill: #f1f2f4;
}
.cells {
  stroke: #9da0a8;
}
.accent-cell {
  fill: #fff;
  stroke: #1a5bbe;
  stroke-width: 2;
}
.caret {
  stroke: #1a5bbe;
  stroke-width: 1.5;
}
.qed {
  fill: none;
  stroke: #26282c;
}
</style>
