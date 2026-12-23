<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
  import type { Node } from 'prosemirror-model'
  import { editor } from '../editor/editor.svelte'
  import { mathMarkup } from '../editor/math-markup'
  import {
    describe,
    listTargets,
    numberOf,
    targetsById,
    withWord,
    type CrossReferenceForm,
    type Target,
    type TargetKind,
  } from '../editor/targets'
  import { titleParts } from '../editor/title-parts'
  import { crossReference } from '../state/cross-reference.svelte'
  import { FORM_LABELS } from './cross-reference-labels'
  import IconButton from './IconButton.svelte'

  const kinds: Record<TargetKind, { label: string; empty: string }> = {
    heading: { label: 'Titres', empty: 'Aucun titre dans le document.' },
    figure: { label: 'Figures', empty: 'Aucune image dans le document.' },
    table_figure: { label: 'Tableaux', empty: 'Aucun tableau dans le document.' },
    equation: { label: 'Équations', empty: 'Aucune équation sur sa propre ligne dans le document.' },
  }
  const forms = Object.keys(FORM_LABELS) as CrossReferenceForm[]

  let kind = $state<TargetKind>('heading')
  let query = $state('')
  let pos = $state<number | null>(null)
  let wanted = $state<CrossReferenceForm>('label')

  const targets = $derived(crossReference.isOpen ? listTargets(editor.document) : [])
  const byId = $derived(crossReference.isOpen ? targetsById(editor.document) : new Map())
  const shown = $derived(targets.filter((target) => target.kind === kind && matches(target)))
  const selected = $derived(shown.find((target) => target.pos === pos) ?? shown[0])
  const available = $derived(forms.filter((form) => describe(selected, form)))
  /** Le texte demandé, ou le premier possible pour cette cible. */
  const form = $derived(available.includes(wanted) ? wanted : available[0])

  const plain = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const matches = ({ number, title, latex }: Target) => plain(`${number} ${title?.textContent ?? latex}`).includes(plain(query.trim()))

  function openWindow(element: HTMLDialogElement) {
    const current = editor.crossReference
    const target = current && byId.get(current.target)
    query = ''
    wanted = current?.form ?? 'label'
    if (target) {
      kind = target.kind
      pos = target.pos
    } else {
      pos = null
      if (!targets.some((other) => other.kind === kind)) kind = targets[0]?.kind ?? 'heading'
    }
    element.showModal()
    element.querySelector<HTMLElement>('.search input')?.focus()
    element.querySelector('[aria-selected=true][role=option]')?.scrollIntoView({ block: 'center' })
  }

  const drawTitle = (title: Node) => (element: HTMLElement) => element.replaceChildren(...titleParts(title, undefined, byId))

  function example(target: Target, form: CrossReferenceForm) {
    const text = describe(target, form)
    if (text?.shows === 'number') return withWord(text.word, numberOf(target))
    return text?.shows === 'page' ? withWord(text.word, String(editor.pageOf(target.pos))) : ''
  }

  const insert = () => selected && form && crossReference.place(selected.pos, form)

  function moveSelection(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (!step || !selected) return
    event.preventDefault()
    const index = shown.indexOf(selected) + step
    if (!shown[index]) return
    pos = shown[index].pos
    const list = (event.currentTarget as HTMLElement).closest('dialog')!.querySelectorAll('[role=option]')
    list[index].scrollIntoView({ block: 'nearest' })
  }
</script>

{#if crossReference.isOpen}
  <dialog
    aria-labelledby="cross-reference-title"
    {@attach openWindow}
    oncancel={(event) => {
      event.preventDefault()
      crossReference.close()
    }}
  >
    <form
      onsubmit={(event) => {
        event.preventDefault()
        insert()
      }}
    >
      <header>
        <h2 id="cross-reference-title">{t('Renvoi')}</h2>
        <IconButton label="Fermer" onclick={() => crossReference.close()}>
          <Icon name="x" size={14} />
        </IconButton>
      </header>
      <div class="body">
        <div class="kinds" role="tablist" aria-orientation="vertical">
          {#each Object.keys(kinds) as TargetKind[] as name (name)}
            <button type="button" role="tab" aria-selected={kind === name} onclick={() => (kind = name)}>
              {t(kinds[name].label)}
              <span>{targets.filter((target) => target.kind === name).length}</span>
            </button>
          {/each}
        </div>
        <div class="work">
          <label class="search">
            <Icon name="search" size={14} />
            <input
              type="text"
              aria-label={t('Rechercher une cible')}
              aria-controls="cross-reference-targets"
              placeholder={t('Rechercher')}
              spellcheck="false"
              bind:value={query}
              onkeydown={moveSelection}
            />
          </label>
          <div class="targets" id="cross-reference-targets" role="listbox" aria-label={t(kinds[kind].label)}>
            {#each shown as target (target.pos)}
              <!-- Le clavier reste dans le champ de recherche, dont les flèches parcourent la liste. -->
              <button
                type="button"
                role="option"
                tabindex="-1"
                aria-selected={target === selected}
                style:padding-left="{10 + Math.max(0, target.level - 1) * 16}px"
                onclick={() => (pos = target.pos)}
                ondblclick={insert}
              >
                <span class={['number', { none: !target.number }]}>{target.number ? numberOf(target) : t('Sans numéro')}</span>
                {#if target.title?.childCount}
                  {const title = $derived(target.title)}
                  <span class="title" {@attach drawTitle(title)}></span>
                {:else if target.latex}
                  <!-- eslint-disable-next-line svelte/no-at-html-tags -- dessin de MathLive, à partir d'une équation vérifiée -->
                  <span class="title">{@html mathMarkup(`\\textstyle ${target.latex}`)}</span>
                {:else}
                  <span class="title none">{t(target.kind === 'heading' ? 'Titre vide' : 'Sans légende')}</span>
                {/if}
              </button>
            {:else}
              <p>{t(query.trim() ? 'Aucun résultat.' : kinds[kind].empty)}</p>
            {/each}
          </div>
          <fieldset>
            <legend>{t('Texte du renvoi')}</legend>
            {#each forms as name (name)}
              {const text = $derived(selected && describe(selected, name))}
              <label class={{ unavailable: !available.includes(name) }}>
                <input
                  type="radio"
                  name="form"
                  value={name}
                  disabled={!available.includes(name)}
                  checked={form === name}
                  onchange={() => (wanted = name)}
                />
                {t(FORM_LABELS[name])}
                {#if text?.shows === 'title' && name === 'title'}
                  <span class="example" {@attach drawTitle(text.title)}></span>
                {:else if text && text.shows !== 'title'}
                  <span class="example">{example(selected, name)}</span>
                {/if}
              </label>
            {/each}
          </fieldset>
        </div>
      </div>
      <footer>
        <button type="button" onclick={() => crossReference.close()}>{t('Annuler')}</button>
        <button type="submit" class="primary" disabled={!form}>{t(editor.crossReference ? 'Changer la cible' : 'Insérer')}</button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 640px;
    max-width: calc(100vw - 32px);
    height: 520px;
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
  .kinds {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 150px;
    padding: var(--space-4) var(--space-3);
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .kinds button {
    display: flex;
    justify-content: space-between;
    padding: 6px 10px;
    font: var(--ui-label);
    text-align: left;
  }
  .kinds button span {
    color: var(--ink-muted);
    font-weight: 400;
  }
  .kinds button:hover,
  .targets button:hover {
    background: var(--bg-hover);
  }
  .kinds button[aria-selected='true'] {
    background: var(--accent-soft);
    font-weight: 600;
  }
  .targets button[aria-selected='true'] {
    background: var(--accent-soft);
  }
  .work {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    min-width: 0;
    padding: var(--space-4);
  }
  .search {
    position: relative;
    display: flex;
    flex: none;
    align-items: center;
    color: var(--ink-muted);
  }
  .search :global(svg) {
    position: absolute;
    left: var(--space-3);
  }
  .search input {
    box-sizing: border-box;
    width: 100%;
    height: var(--size-control-lg);
    padding: 0 var(--space-3) 0 28px;
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: var(--ink);
    font: var(--ui-label);
    user-select: text;
    -webkit-user-select: text;
  }
  .targets {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  .targets button {
    display: flex;
    gap: var(--space-3);
    align-items: baseline;
    width: 100%;
    padding: 6px 10px;
    border-radius: 0;
    font: var(--ui-label);
    text-align: left;
  }
  .targets p {
    margin: 0;
    padding: var(--space-5);
    color: var(--ink-muted);
    text-align: center;
  }
  .number {
    flex: none;
    min-width: 32px;
    font-weight: 600;
  }
  .number.none {
    font-weight: 400;
  }
  .none {
    color: var(--ink-muted);
  }
  .title,
  .example {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  fieldset {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-3);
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
  fieldset label {
    display: flex;
    gap: var(--space-3);
    align-items: center;
  }
  fieldset input {
    margin: 0;
    accent-color: var(--accent);
  }
  .unavailable {
    color: var(--ink-muted);
  }
  .example {
    color: var(--ink-muted);
    text-align: right;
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
