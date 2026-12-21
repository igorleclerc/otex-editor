<script lang="ts">
  import 'prosemirror-view/style/prosemirror.css'
  import { editor } from '../editor/editor.svelte'
</script>

<main>
  <div class="page" {@attach (element) => editor.mount(element)}></div>
</main>

<style>
  main {
    flex: 1;
    min-width: 0;
    padding: var(--space-6);
    overflow: auto;
    scroll-padding: var(--space-6);
    background: var(--bg-canvas);
  }
  .page {
    /* La page reste blanche en thème sombre : ses couleurs sont donc celles du thème clair. */
    --ink-muted: #5c5c5c;
    color-scheme: light;

    width: 640px;
    max-width: 100%;
    margin: 0 auto;
    background: var(--page);
    box-shadow: var(--shadow-page);
    color: var(--page-ink);
    font: var(--doc-body);
  }

  /* Contenu créé par ProseMirror. */
  .page :global {
    .ProseMirror {
      /* Proportions d'une feuille A4. */
      min-height: 905px;
      padding: 64px 72px;
      outline: none;
      cursor: text;
      /* `break-spaces`, posé par ProseMirror, décale les lignes justifiées. */
      white-space: pre-wrap;
      hyphens: auto;
      overflow-wrap: break-word;
      user-select: text;
      -webkit-user-select: text;
    }
    .ProseMirror > :first-child {
      margin-top: 0;
    }
    p {
      margin: 0 0 12px;
      text-align: justify;
    }
    p[data-align='left'] {
      text-align: left;
    }
    p[data-align='center'] {
      text-align: center;
    }
    h1 {
      margin: 40px 0 24px;
      font: var(--doc-h1);
    }
    h1[data-number]::before {
      display: block;
      margin-bottom: 4px;
      color: var(--ink-muted);
      font: 400 14px/22px var(--doc);
      letter-spacing: 0.04em;
      text-transform: uppercase;
      content: attr(data-number);
    }
    h2,
    h3 {
      margin: 20px 0 8px;
      font: var(--doc-h2);
    }
    h3 {
      font-size: 15px;
      line-height: 22px;
    }
    h2[data-number]::before,
    h3[data-number]::before {
      margin-right: 0.6em;
      content: attr(data-number);
    }
    blockquote {
      margin: 0 0 12px;
      padding: 0 32px;
    }
    ul,
    ol {
      margin: 0 0 12px;
      padding-left: 28px;
    }
    li > p {
      margin-bottom: 4px;
    }
    li > ul,
    li > ol {
      margin-bottom: 4px;
    }
    sup,
    sub {
      font-size: 0.7em;
      line-height: 0;
    }
    .small-caps {
      font-variant-caps: small-caps;
    }
  }
</style>
