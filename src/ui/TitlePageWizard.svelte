<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { tick } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import { translate } from '../i18n/translate'
  import { editor } from '../editor/editor.svelte'
  import { pickImages, readImage } from '../editor/image'
  import {
    COLORS,
    KIND_GROUPS,
    KINDS,
    LAYOUTS,
    LOGO_HEIGHTS,
    LONGEST,
    MAX_LOGOS,
    type FieldName,
    type TitlePageLayout,
  } from '../editor/title-page'
  import { messageOf } from '../state/error'
  import { titlePageWizard as wizard } from '../state/title-page.svelte'
  import IconButton from './IconButton.svelte'
  import TitlePageView from './TitlePageView.svelte'

  const STEPS = ['Modèle', 'Informations', 'Logos', 'Vérification']
  const heights = [
    ['Petite', LOGO_HEIGHTS.small],
    ['Moyenne', LOGO_HEIGHTS.medium],
    ['Grande', LOGO_HEIGHTS.large],
  ] as const

  let form = $state<HTMLFormElement>()
  let logoError = $state('')

  const draft = $derived(wizard.draft)
  const font = $derived(editor.settings.font)
  const fields = $derived(draft ? KINDS[draft.kind].fields : [])
  const valueOf = (name: FieldName) => draft?.fields[name]?.trim() ?? ''
  const isLast = $derived(wizard.step === STEPS.length - 1)

  function openWindow(element: HTMLDialogElement) {
    logoError = ''
    element.showModal()
    void focusStep()
  }

  async function focusStep(field?: FieldName) {
    await tick()
    const target = field ? `[name="${field}"]` : 'input:checked, input[type=text], .add, .primary'
    form?.querySelector<HTMLElement>(`.work :is(${target})`)?.focus()
  }

  function goToStep(step: number, field?: FieldName) {
    wizard.step = step
    void focusStep(field)
  }

  function next() {
    if (!isLast) goToStep(wizard.step + 1)
    else if (valueOf('title')) wizard.save()
  }

  async function addLogo() {
    const [file] = await pickImages(false)
    if (!file) return
    logoError = ''
    try {
      const logo = await readImage(file)
      if (wizard.draft && wizard.draft.logos.length < MAX_LOGOS) wizard.draft.logos.push(logo)
    } catch (error) {
      logoError = messageOf(error)
    }
  }
</script>

{#if draft}
  <dialog
    aria-labelledby="title-page-wizard-title"
    {@attach openWindow}
    oncancel={(event) => {
      // Fermer le choix d'un fichier envoie aussi cet événement.
      if (event.target !== event.currentTarget) return
      event.preventDefault()
      wizard.close()
    }}
  >
    <form
      bind:this={form}
      onsubmit={(event) => {
        event.preventDefault()
        next()
      }}
    >
      <header>
        <h2 id="title-page-wizard-title">{t('Assistant de page de garde')}</h2>
        <IconButton label="Fermer" onclick={wizard.close}><Icon name="x" size={14} /></IconButton>
      </header>
      <div class="body">
        <nav aria-label={t('Étapes')}>
          {#each STEPS as step, i (step)}
            <button type="button" aria-current={i === wizard.step ? 'step' : undefined} onclick={() => goToStep(i)}>
              <span class={['mark', { reached: i <= wizard.step }]}>
                {#if i < wizard.step}<Icon name="check" size={12} strokeWidth={2} />{:else}{i + 1}{/if}
              </span>
              {t(step)}
            </button>
          {/each}
        </nav>

        <div class="work">
          {#if wizard.step === 0}
            <fieldset>
              <legend>{t('Type de document')}</legend>
              {#each KIND_GROUPS as [group, kinds] (group)}
                <div class="group" role="group" aria-label={t(group)}>
                  <span>{t(group)}</span>
                  {#each kinds as kind (kind)}
                    <label class="choice">
                      <input
                        type="radio"
                        name="kind"
                        value={kind}
                        bind:group={draft.kind}
                        onchange={() => (draft.layout = KINDS[kind].layout)}
                      />
                      {t(KINDS[kind].label)}
                    </label>
                  {/each}
                </div>
              {/each}
            </fieldset>
            <fieldset>
              <legend>{t('Couleur')}</legend>
              <div class="colors">
                {#each Object.entries(COLORS) as [color, label] (color)}
                  <input
                    type="radio"
                    name="color"
                    value={color}
                    aria-label={t(label)}
                    title={t(label)}
                    style:--swatch="#{color}"
                    bind:group={draft.color}
                  />
                {/each}
              </div>
            </fieldset>
            <fieldset>
              <legend>{t('Présentation##design')}</legend>
              <div class="layouts">
                {#each Object.entries(LAYOUTS) as [layout, label] (layout)}
                  <label class="choice layout">
                    <span class="thumbnail" aria-hidden="true">
                      <TitlePageView page={{ ...draft, layout: layout as TitlePageLayout }} {font} language={editor.language} sheet={editor.sheet} samples width={70} />
                    </span>
                    <span class="name">
                      <input type="radio" name="layout" value={layout} bind:group={draft.layout} />
                      {t(label)}
                    </span>
                  </label>
                {/each}
              </div>
            </fieldset>
          {:else if wizard.step === 1}
            <div class="fields">
              {#each fields as { name, label, example, half, long } (name)}
                <label class={{ half }}>
                  {t(label)}
                  {#if long}
                    <textarea
                      {name}
                      placeholder={translate(example, editor.language)}
                      maxlength={LONGEST}
                      rows="5"
                      spellcheck="false"
                      bind:value={() => draft.fields[name] ?? '', (value) => (draft.fields[name] = value)}
                    ></textarea>
                  {:else}
                    <input
                      type="text"
                      {name}
                      placeholder={translate(example, editor.language)}
                      maxlength="300"
                      autocomplete="off"
                      spellcheck="false"
                      bind:value={() => draft.fields[name] ?? '', (value) => (draft.fields[name] = value)}
                    />
                  {/if}
                </label>
              {/each}
            </div>
            <p class="hint">{t("Un champ vide n'apparaît pas sur la page.")}</p>
          {:else if wizard.step === 2}
            <div class="logos">
              {#each draft.logos as logo, i (i)}
                <div class="logo">
                  <img src={logo.src} alt={t('Logo {number}', { number: i + 1 })} />
                  <button type="button" class="action" onclick={() => draft.logos.splice(i, 1)}>
                    <Icon name="trash-2" size={14} />{t('Retirer')}
                  </button>
                </div>
              {/each}
              {#if draft.logos.length < MAX_LOGOS}
                <button type="button" class="logo add" onclick={addLogo}>
                  <Icon name="image-plus" size={24} strokeWidth={1.3} />
                  {t(draft.logos.length ? 'Ajouter un second logo' : 'Ajouter un logo')}
                </button>
              {/if}
            </div>
            {#if logoError}<p class="error" role="alert">{t(logoError)}</p>{/if}
            {#if draft.logos.length === MAX_LOGOS}
              <button type="button" class="action" onclick={() => draft.logos.reverse()}>
                <Icon name="arrow-left-right" size={14} />{t('Échanger les deux logos')}
              </button>
            {/if}
            {#if draft.logos.length}
              <fieldset>
                <legend>{t('Taille')}</legend>
                <div class="sizes">
                  {#each heights as [label, height] (height)}
                    <label><input type="radio" name="logo-height" value={height} bind:group={draft.logoHeight} />{t(label)}</label>
                  {/each}
                </div>
              </fieldset>
            {/if}
            <p class="hint">{t('Les logos se placent en haut de la page. Vous pouvez aussi continuer sans logo.')}</p>
          {:else}
            <dl>
              <dt>{t('Modèle')}</dt>
              <dd>{t('{kind}, présentation {layout}', { kind: t(KINDS[draft.kind].label), layout: t(LAYOUTS[draft.layout]).toLowerCase() })}</dd>
              <button type="button" onclick={() => goToStep(0)} aria-label={t('Modifier le modèle')}>{t('Modifier')}</button>
              {#each fields as { name, label } (name)}
                {const value = $derived(valueOf(name))}
                <dt>{t(label)}</dt>
                <dd class={{ missing: !value, error: !value && name === 'title' }}>
                  {value || t(name === 'title' ? 'Il faut un titre' : 'Non rempli')}
                </dd>
                <button type="button" onclick={() => goToStep(1, name)} aria-label={t('Modifier : {label}', { label: t(label) })}>{t('Modifier')}</button>
              {/each}
              <dt>{t('Logos')}</dt>
              <dd class={{ missing: !draft.logos.length }}>{t(['Aucun', '1 logo', '2 logos'][draft.logos.length])}</dd>
              <button type="button" onclick={() => goToStep(2)} aria-label={t('Modifier les logos')}>{t('Modifier')}</button>
            </dl>
          {/if}
        </div>

        <div class="preview">
          {t('Aperçu en direct')}
          <div class="sheet"><TitlePageView page={draft} {font} language={editor.language} sheet={editor.sheet} samples={!isLast} width={250} /></div>
        </div>
      </div>
      <footer>
        <span>{t('Étape {step} sur {steps}', { step: wizard.step + 1, steps: STEPS.length })}</span>
        {#if !wizard.isNew}
          <button type="button" class="remove" onclick={wizard.remove}>{t('Supprimer la page de garde')}</button>
        {/if}
        <span class="gap"></span>
        <button type="button" onclick={wizard.close}>{t('Annuler')}</button>
        <button type="button" disabled={wizard.step === 0} onclick={() => goToStep(wizard.step - 1)}>{t('Précédent')}</button>
        <button type="submit" class="primary" disabled={isLast && !valueOf('title')}>
          {t(!isLast ? 'Suivant' : wizard.isNew ? 'Insérer' : 'Mettre à jour')}
        </button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 1000px;
    max-width: calc(100vw - 32px);
    height: 720px;
    max-height: calc(100vh - 32px);
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
    font: var(--ui-label);
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  form {
    display: flex;
    flex-direction: column;
    height: 100%;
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
  nav {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 180px;
    padding: 14px 10px;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  nav button {
    display: flex;
    gap: 10px;
    align-items: center;
    padding: 8px 10px;
    text-align: left;
  }
  nav button:hover {
    background: var(--bg-hover);
  }
  nav button[aria-current] {
    background: var(--accent-soft);
    font-weight: 600;
  }
  .mark {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 20px;
    height: 20px;
    border: 1px solid var(--line-strong);
    border-radius: 10px;
    color: var(--ink-muted);
    font-size: 11px;
  }
  .mark.reached {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
  }
  .work {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-5);
    min-width: 0;
    padding: var(--space-5);
    overflow-y: auto;
  }
  fieldset {
    min-width: 0;
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: var(--space-3);
    padding: 0;
    font-weight: 600;
  }
  input[type='radio'] {
    accent-color: var(--accent);
  }
  .group {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    margin-bottom: var(--space-3);
  }
  .group > span {
    flex: none;
    width: 64px;
    color: var(--ink-muted);
  }
  .colors {
    display: flex;
    gap: var(--space-4);
    padding: 2px;
  }
  .colors input {
    width: 22px;
    height: 22px;
    appearance: none;
    border: 2px solid var(--bg-raised);
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .colors input:checked {
    box-shadow: 0 0 0 2px var(--accent);
  }
  .colors input:focus-visible {
    outline-offset: 3px;
  }
  .choice {
    display: flex;
    gap: var(--space-3);
    align-items: center;
    padding: 6px 8px;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  .choice:hover {
    background: var(--bg-hover);
  }
  .choice:has(:checked) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .layouts {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-3);
  }
  .layout {
    flex-direction: column;
    padding: var(--space-3);
  }
  .thumbnail {
    border: 1px solid var(--line);
  }
  .name {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }
  .fields {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }
  .fields label {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    grid-column: span 2;
  }
  .fields label.half {
    grid-column: span 1;
  }
  .fields input {
    height: var(--size-control-lg);
  }
  .fields :is(input, textarea) {
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    user-select: text;
    -webkit-user-select: text;
  }
  .fields textarea {
    padding: var(--space-3);
    color: inherit;
    font: inherit;
    resize: none;
  }
  .hint {
    margin: 0;
    color: var(--ink-muted);
  }
  .error {
    margin: 0;
    color: var(--danger-text);
  }
  .logos {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
  }
  .logo {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    align-items: center;
    justify-content: space-between;
    height: 140px;
    padding: var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  /* Un logo sombre reste visible en thème sombre. */
  .logo img {
    flex: 1;
    min-height: 0;
    max-width: 100%;
    padding: var(--space-2);
    background: #fff;
    object-fit: contain;
  }
  .add {
    justify-content: center;
    border: 1px dashed var(--line-strong);
    color: var(--ink-muted);
  }
  .add:hover {
    background: var(--bg-hover);
  }
  .action {
    display: flex;
    gap: var(--space-2);
    align-items: center;
    align-self: center;
    height: var(--size-control);
    padding: 0 var(--space-3);
  }
  .work > .action {
    align-self: flex-start;
  }
  .action:hover {
    background: var(--bg-hover);
  }
  .sizes {
    display: flex;
    gap: var(--space-5);
  }
  .sizes label {
    display: flex;
    gap: var(--space-2);
    align-items: center;
  }
  dl {
    display: grid;
    grid-template-columns: 180px minmax(0, 1fr) auto;
    margin: 0;
  }
  dl > * {
    padding: 6px var(--space-4) 6px 0;
    border-bottom: 1px solid var(--line);
  }
  dt {
    color: var(--ink-muted);
  }
  dd {
    margin: 0;
    overflow-wrap: break-word;
  }
  dd.missing {
    color: var(--ink-muted);
  }
  dd.missing.error {
    color: var(--danger-text);
  }
  dl button {
    padding-right: 0;
    border-radius: 0;
    color: var(--accent);
  }
  dl button:hover {
    text-decoration: underline;
  }
  .preview {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-3);
    align-items: center;
    width: 290px;
    padding-top: 14px;
    background: var(--bg-canvas);
    color: var(--ink-muted);
    font-size: 11px;
  }
  .sheet {
    box-shadow: var(--shadow-page);
  }
  footer {
    display: flex;
    flex: none;
    gap: var(--space-3);
    align-items: center;
    height: 52px;
    padding: 0 var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer span {
    color: var(--ink-muted);
  }
  .gap {
    flex: 1;
  }
  footer button {
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
  }
  footer button:hover {
    background: var(--bg-hover);
  }
  footer button:disabled {
    opacity: 0.5;
  }
  footer .remove {
    margin-left: var(--space-3);
    border-color: transparent;
    background: none;
    color: var(--danger-text);
  }
  footer .primary,
  footer .primary:hover {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
</style>
