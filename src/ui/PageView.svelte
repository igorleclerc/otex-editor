<!-- Page d'exemple. L'édition (ProseMirror) prendra la place de cet article. -->
<main>
  <article>
    <p class="chapter">CHAPITRE 1</p>
    <h1>Introduction</h1>
    <h2>1.1 Contexte</h2>
    <p>
      Le mode visuel montre le document tel qu'il sortira en PDF : titres numérotés, paragraphes justifiés, notes et
      références, sans aucune commande à l'écran.
    </p>
    <div class="equation">
      <span class="tag">Équation</span>
      <span class="formula">E = mc<sup>2</sup></span>
      <span class="number">(1.1)</span>
    </div>
    <p>
      Un clic sur l'équation l'ouvre en édition visuelle ; ses réglages (numérotation, alignement) apparaissent dans le
      panneau Propriétés, à droite.
    </p>
    <h2>1.2 Problématique</h2>
    <p>
      Les citations s'insèrent depuis la bibliographie, comme ceci <span class="cite">[1]</span>, et la liste des
      références se met à jour toute seule.
    </p>
  </article>
</main>

<style>
  main {
    flex: 1;
    min-width: 0;
    padding: var(--space-6);
    overflow: auto;
    background: var(--bg-canvas);
  }
  article {
    /* La page reste blanche en thème sombre : ses couleurs sont donc celles du thème clair. */
    --accent: #1a5bbe;
    --on-accent: #ffffff;
    --ink-muted: #5c5c5c;

    width: 640px;
    max-width: 100%;
    /* Proportions d'une feuille A4. */
    min-height: 905px;
    margin: 0 auto;
    padding: 64px 72px;
    background: var(--page);
    box-shadow: var(--shadow-page);
    color: var(--page-ink);
    font: var(--doc-body);
    hyphens: auto;
    overflow-wrap: break-word;
    user-select: text;
    -webkit-user-select: text;
  }
  p {
    margin: 0 0 12px;
    text-align: justify;
  }
  .chapter {
    margin-bottom: 4px;
    color: var(--ink-muted);
    font-size: 14px;
    letter-spacing: 0.04em;
  }
  h1 {
    margin: 0 0 24px;
    font: var(--doc-h1);
  }
  h2 {
    margin: 20px 0 8px;
    font: var(--doc-h2);
  }
  h1 + h2 {
    margin-top: 0;
  }
  .equation {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    margin: 20px 0 16px;
    padding: 12px 0;
    border: 2px solid var(--accent);
    border-radius: var(--radius-md);
    background: #f7fafe;
  }
  .formula {
    font-size: 18px;
    font-style: italic;
  }
  .formula sup {
    font-size: 12px;
    line-height: 0;
  }
  .number {
    position: absolute;
    right: 12px;
  }
  .tag {
    position: absolute;
    top: -11px;
    left: 8px;
    padding: 0 4px;
    border-radius: var(--radius-sm);
    background: var(--accent);
    color: var(--on-accent);
    font: 400 11px/18px var(--sans);
  }
  .cite {
    color: var(--accent);
  }
</style>
