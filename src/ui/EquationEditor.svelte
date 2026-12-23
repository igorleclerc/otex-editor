<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { language, t } from '../i18n/index.svelte'
  import { editor } from '../editor/editor.svelte'
  import { MathfieldElement } from 'mathlive'
  import { tick } from 'svelte'
  import { mathError, PALETTES, PLACEHOLDER, symbolPreview } from '../editor/math'
  import { LETTER_SHAPES, mathMarkup } from '../editor/math-markup'
  import { equationEditor } from '../state/equation.svelte'
  import IconButton from './IconButton.svelte'

  MathfieldElement.fontsDirectory = null
  MathfieldElement.soundsDirectory = null
  $effect(() => {
    MathfieldElement.locale = language()
    MathfieldElement.decimalSeparator = editor.language === 'fr' ? ',' : '.'
  })

  const request = $derived(equationEditor.current)
  const categories = Object.keys(PALETTES)

  let field: MathfieldElement | null = null
  let category = $state(categories[0])
  let latex = $state('')
  let display = $state(true)
  let numbered = $state(true)
  let inText = $state(false)

  const error = $derived.by(() => {
    if (!latex.trim()) return ''
    // Une case vide est normale tant qu'on écrit : on le signale sans parler d'erreur.
    return mathError(latex.replaceAll(PLACEHOLDER, '')) ?? ''
  })
  const hasEmptyBox = $derived(latex.includes(PLACEHOLDER))
  const ready = $derived(!!latex.trim() && !error && !hasEmptyBox)

  function openWindow(element: HTMLDialogElement) {
    const { draft } = equationEditor.current!
    ;({ latex, display, numbered } = draft)
    category = categories[0]
    inText = false
    element.showModal()
  }

  function createField(place: HTMLElement) {
    const mathfield = new MathfieldElement()
    mathfield.mathVirtualKeyboardPolicy = 'manual'
    mathfield.setAttribute('aria-label', t('Équation'))
    place.append(mathfield)
    mathfield.menuItems = []
    mathfield.letterShapeStyle = LETTER_SHAPES
    mathfield.value = equationEditor.current!.draft.latex
    // Échap ferme la fenêtre ; « \ » suffit pour taper une commande LaTeX.
    mathfield.keybindings = mathfield.keybindings.filter(({ key, ifMode }) => key !== '[Escape]' || ifMode === 'latex')
    // Un raccourci ne doit pas écrire ce que le PDF refuserait.
    mathfield.inlineShortcuts = Object.fromEntries(
      Object.entries(mathfield.inlineShortcuts).filter(([, shortcut]) => {
        const value = typeof shortcut === 'string' ? shortcut : shortcut.value
        return mathError(value.replace(/#[?@0]/g, 'x')) === null
      }),
    )
    mathfield.addEventListener('mode-change', () => (inText = mathfield.mode === 'text'))
    // Le champ n'est haut que d'une ligne : tout le cadre doit répondre au clic.
    place.addEventListener('pointerdown', (event) => {
      if (event.target !== place) return
      event.preventDefault()
      mathfield.focus()
    })
    mathfield.addEventListener('input', () => (latex = mathfield.value))
    mathfield.addEventListener(
      'keydown',
      (event) => {
        if (mathfield.mode === 'latex') return
        if (event.key === 'Escape') {
          event.preventDefault()
          event.stopPropagation()
          request?.answer(null)
        } else if (event.key === 'Enter' && !event.ctrlKey && !event.altKey && !event.metaKey) {
          event.preventDefault()
          event.stopPropagation()
          submit()
        } else if (event.key === '"') {
          // Les guillemets ouvrent et ferment un texte.
          event.preventDefault()
          event.stopPropagation()
          mathfield.executeCommand(['switchMode', mathfield.mode === 'text' ? 'math' : 'text'])
        } else if (event.key === 'ArrowRight' && mathfield.mode === 'text' && mathfield.position === mathfield.lastOffset) {
          event.preventDefault()
          event.stopPropagation()
          mathfield.executeCommand(['switchMode', 'math'])
        }
      },
      { capture: true },
    )
    field = mathfield
    void tick().then(() => {
      mathfield.focus()
      mathfield.executeCommand('moveToMathfieldEnd')
    })
    return () => {
      field = null
      mathfield.remove()
    }
  }

  function insert(symbol: string) {
    if (!field) return
    field.insert(symbol, {
      focus: true,
      mode: 'math',
      // Un texte d'exemple se remplace en tapant.
      selectionMode: symbol.startsWith('\\text') ? 'item' : 'placeholder',
    })
    latex = field.value
  }

  function editSource(source: string) {
    latex = source.replace(/\s+/g, ' ')
    if (field && !mathError(latex.replaceAll(PLACEHOLDER, ''))) field.setValue(latex, { silenceNotifications: true })
  }

  function submit() {
    // Le champ prévient avec un léger retard : on relit ce qui vient d'être tapé.
    if (field && !error) latex = field.value
    if (ready) request?.answer({ latex: latex.trim(), display, numbered })
  }
</script>

{#if request}
  <dialog
    aria-labelledby="equation-title"
    {@attach openWindow}
    oncancel={(event) => {
      event.preventDefault()
      request.answer(null)
    }}
  >
    <header>
      <h2 id="equation-title">{t("Éditeur d'équation")}</h2>
      <IconButton label="Fermer" onclick={() => request.answer(null)}>
        <Icon name="x" size={14} />
      </IconButton>
    </header>
    <div class="body">
      <div class="categories" role="tablist" aria-label={t('Catégories')} aria-orientation="vertical">
        {#each categories as name (name)}
          <button
            type="button"
            role="tab"
            aria-selected={name === category}
            aria-controls="equation-symbols"
            onclick={() => (category = name)}
          >
            {t(name)}
          </button>
        {/each}
      </div>
      <div class="work">
        <div class={['formula', { inline: !display }]}>
          <div class="field" {@attach createField}></div>
          {#if display && numbered}<span class="number">({request.number})</span>{/if}
        </div>
        <p class={{ error }} role="status">
          {#if error}
            {t(error)}
          {:else if inText}
            {t('Vous écrivez du texte. La flèche droite revient aux mathématiques.')}
          {:else if hasEmptyBox}
            {t('Il reste une case vide à remplir ou à effacer. Tab passe à la case suivante.')}
          {:else}
            {t("Cliquez sur un symbole pour l'insérer à la position du curseur. Tab passe à la case suivante.")}
          {/if}
        </p>
        <div class={['symbols', { wide: category === 'Matrices' }]} id="equation-symbols" role="tabpanel" aria-label={t(category)}>
          {#each PALETTES[category] as symbol (symbol.latex)}
            <!-- L'appui ne doit pas retirer le curseur de l'équation. -->
            <button
              type="button"
              title={t(symbol.name)}
              aria-label={t(symbol.name)}
              onpointerdown={(event) => event.preventDefault()}
              onmousedown={(event) => event.preventDefault()}
              onclick={() => insert(symbol.latex.replace('texte', t('texte')))}
            >
              <!-- eslint-disable-next-line svelte/no-at-html-tags -- symboles écrits dans math.ts -->
              {@html mathMarkup(symbolPreview(symbol.latex.replace('texte', t('texte'))))}
            </button>
          {/each}
        </div>
        <details>
          <summary>{t('Voir le code LaTeX (pour les curieux)')}</summary>
          <textarea
            aria-label={t('Code LaTeX')}
            rows="2"
            spellcheck="false"
            value={latex}
            oninput={(event) => editSource(event.currentTarget.value)}
          ></textarea>
        </details>
        <div class="options">
          <label><input type="radio" name="display" checked={display} onchange={() => (display = true)} /> {t('Sur sa propre ligne')}</label>
          <label><input type="radio" name="display" checked={!display} onchange={() => (display = false)} /> {t('Dans le texte')}</label>
          {#if display}<label><input type="checkbox" bind:checked={numbered} /> {t('Numérotée')}</label>{/if}
        </div>
      </div>
    </div>
    <footer>
      <button type="button" onclick={() => request.answer(null)}>{t('Annuler')}</button>
      <button type="button" class="primary" disabled={!ready} onclick={submit}>
        {t(request.isNew ? "Insérer l'équation" : "Modifier l'équation")}
      </button>
    </footer>
  </dialog>
{/if}

<style>
  dialog {
    display: flex;
    flex-direction: column;
    width: 820px;
    max-width: calc(100vw - 32px);
    height: 600px;
    max-height: calc(100vh - 32px);
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  header {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: space-between;
    height: 44px;
    padding: 0 var(--space-3) 0 var(--space-5);
    border-bottom: 1px solid var(--line);
  }
  h2 {
    margin: 0;
    font: var(--ui-title);
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .categories {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 170px;
    padding: var(--space-4) var(--space-3);
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .categories button {
    padding: 6px 10px;
    font: var(--ui-label);
    text-align: left;
  }
  .categories button:hover {
    background: var(--bg-hover);
  }
  .categories button[aria-selected='true'] {
    background: var(--accent-soft);
    font-weight: 600;
  }
  .work {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
    padding: var(--space-5);
  }
  .formula {
    display: flex;
    flex: none;
    align-items: center;
    height: 120px;
    padding: 0 14px;
    border: 2px solid var(--accent);
    border-radius: var(--radius-md);
    /* L'équation s'écrit sur du blanc, comme sur la page. */
    background: var(--page);
    color: var(--page-ink);
    color-scheme: light;
  }
  .field {
    display: flex;
    flex: 1;
    align-items: center;
    align-self: stretch;
    min-width: 0;
    cursor: text;
  }
  .field :global(math-field) {
    display: block;
    width: 100%;
    max-height: 116px;
    overflow: auto;
    scrollbar-width: none;
    border: 0;
    outline: none;
    background: transparent;
    color: inherit;
    font-size: 24px;
    --text-font-family: 'Latin Modern Roman', serif;
    text-align: center;
  }
  .field :global(math-field::part(content)) {
    justify-content: center;
  }
  .field :global(math-field::part(virtual-keyboard-toggle)),
  .field :global(math-field::part(menu-toggle)) {
    display: none;
  }
  .number {
    flex: none;
    font: 16px 'Latin Modern Roman', serif;
  }
  .work p {
    flex: none;
    margin: 0;
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .work p.error {
    color: var(--danger-text);
  }
  .symbols {
    display: grid;
    flex: 1;
    grid-template-columns: repeat(8, minmax(0, 1fr));
    grid-auto-rows: 40px;
    align-content: start;
    gap: var(--space-2);
    min-height: 0;
    overflow-y: auto;
  }
  .symbols.wide {
    grid-template-columns: repeat(4, minmax(0, 1fr));
    grid-auto-rows: 72px;
  }
  .symbols button {
    display: flex;
    align-items: center;
    justify-content: center;
    overflow: hidden;
    border: 1px solid var(--line);
    background: var(--bg-raised);
    font-size: 13px;
  }
  .symbols button:hover {
    background: var(--bg-hover);
  }
  details {
    flex: none;
    padding: var(--space-3) 10px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
    font: var(--ui-label);
  }
  summary {
    color: var(--accent);
  }
  textarea {
    display: block;
    width: 100%;
    margin-top: var(--space-3);
    padding: var(--space-2) var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: inherit;
    font: 12px/1.5 var(--mono);
    resize: none;
    user-select: text;
    -webkit-user-select: text;
  }
  .options {
    display: flex;
    flex: none;
    gap: var(--space-5);
    font: var(--ui-label);
  }
  .options label {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .options input {
    accent-color: var(--accent);
  }
  footer {
    display: flex;
    flex: none;
    justify-content: flex-end;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer button {
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  footer button:hover {
    background: var(--bg-hover);
  }
  footer .primary,
  footer .primary:hover {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  footer .primary:disabled {
    opacity: 0.5;
  }
</style>
