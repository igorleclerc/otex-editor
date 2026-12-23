<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { tick, untrack } from 'svelte'
  import { t } from '../i18n/index.svelte'
  import { changeSource, deleteSources } from '../editor/citation'
  import { editor } from '../editor/editor.svelte'
  import { formatSource, type Span } from '../editor/references'
  import {
    CITATION_STYLES,
    familyNames,
    isBlank,
    matches,
    readDate,
    SOURCE_FIELDS,
    SOURCE_TYPES,
    type Source,
    type SourceField,
    type SourceType,
  } from '../editor/sources'
  import { bibliography } from '../state/bibliography.svelte'
  import { dialog } from '../state/dialog.svelte'
  import { messageOf } from '../state/error'
  import IconButton from './IconButton.svelte'
  import Select from './Select.svelte'

  let query = $state('')
  let preview = $state.raw<Span[]>([])
  let form = $state<HTMLElement>()
  let identifier = $state('')
  let isSearching = $state(false)
  let answer = $state<{ text: string; isError: boolean } | null>(null)

  const source = $derived(editor.sources.find(({ key }) => key === bibliography.selected))
  const shown = $derived(editor.sources.filter((candidate) => candidate === source || matches(candidate, query)))
  const uncited = $derived(editor.sources.filter(({ key }) => !editor.citationCounts.get(key)).length)
  const types = Object.keys(SOURCE_TYPES) as SourceType[]

  $effect(() => {
    if (!source || isBlank(source)) {
      preview = []
      return
    }
    let current = true
    void formatSource(source, editor.settings.citationStyle, editor.language).then((text) => {
      if (current) preview = text
    })
    return () => (current = false)
  })

  function openWindow(element: HTMLDialogElement) {
    query = ''
    identifier = ''
    answer = null
    element.showModal()
    if (bibliography.startsWithLookup) {
      bibliography.startsWithLookup = false
      element.querySelector<HTMLElement>('.lookup input')?.focus()
      return
    }
    // Une nouvelle source se remplit tout de suite. Sans `untrack`, chaque frappe reprendrait le clavier.
    const isNew = untrack(() => source && isBlank(source))
    element.querySelector<HTMLElement>(isNew ? 'textarea' : 'tr[aria-selected=true], .search input')?.focus()
  }

  function change(values: Partial<Source>) {
    const index = editor.sources.findIndex(({ key }) => key === bibliography.selected)
    editor.runInGroup(changeSource(bibliography.selected!, values))
    // La clé peut changer avec l'auteur ou l'année.
    bibliography.selected = editor.sources[index].key
  }

  /** Garde le texte tapé tant qu'il n'est pas une date, pour pouvoir le corriger. */
  const changeField = (field: SourceField, text: string) => change({ [field]: field === 'date' ? (readDate(text) ?? text) : text })

  async function add() {
    query = ''
    bibliography.add()
    await tick()
    form?.querySelector('textarea')?.focus()
  }

  async function find(event: SubmitEvent) {
    event.preventDefault()
    if (isSearching || !identifier.trim()) return
    isSearching = true
    answer = null
    try {
      const { isKnown } = await bibliography.find(identifier)
      query = ''
      identifier = ''
      answer = {
        text: isKnown ? 'Cette source est déjà dans la bibliographie.' : 'Source ajoutée. Relisez sa fiche avant de la citer.',
        isError: false,
      }
      await tick()
      form?.parentElement?.querySelector('tr[aria-selected=true]')?.scrollIntoView({ block: 'nearest' })
    } catch (error) {
      answer = { text: messageOf(error), isError: true }
    } finally {
      isSearching = false
    }
  }

  async function remove({ key, title }: Source) {
    const count = editor.citationCounts.get(key) ?? 0
    if (count) {
      const answer = await dialog.ask({
        title: 'Supprimer la source ?',
        message: t('« {title} » est citée {count} fois. Ces citations seront aussi retirées du texte.', { title: title || t('Sans titre'), count }),
        actions: [
          { id: 'cancel', label: 'Annuler' },
          { id: 'delete', label: 'Supprimer' },
        ],
        cancel: 'cancel',
      })
      if (answer === 'cancel') return
    }
    const index = editor.sources.findIndex((other) => other.key === key)
    editor.runInGroup(deleteSources([key]))
    bibliography.selected = (editor.sources[index] ?? editor.sources[index - 1])?.key ?? null
  }

  function moveSelection(event: KeyboardEvent) {
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key]
    if (event.key === 'Enter') bibliography.cite()
    else if (step) {
      const next = shown[shown.findIndex(({ key }) => key === bibliography.selected) + step]
      if (!next) return
      bibliography.selected = next.key
      const { nextElementSibling, previousElementSibling } = event.currentTarget as HTMLElement
      const row = step > 0 ? nextElementSibling : previousElementSibling
      if (row instanceof HTMLElement) row.focus()
    } else return
    event.preventDefault()
  }
</script>

{#if bibliography.isOpen}
  <dialog
    aria-labelledby="bibliography-title"
    {@attach openWindow}
    oncancel={(event) => {
      event.preventDefault()
      bibliography.close()
    }}
  >
    <header>
      <h2 id="bibliography-title">{t('Bibliographie')}</h2>
      <IconButton label="Fermer" onclick={() => bibliography.close()}>
        <Icon name="x" size={14} />
      </IconButton>
    </header>
    <div class="body">
      <div class="list">
        <div class="toolbar">
          <label class="search">
            <Icon name="search" size={14} />
            <input type="text" aria-label={t('Rechercher une source')} placeholder={t('Rechercher')} bind:value={query} />
          </label>
          <form class="lookup" onsubmit={find}>
            <label for="lookup">{t('DOI ou ISBN')}</label>
            <input
              id="lookup"
              type="text"
              placeholder={t('10.xxxx/…')}
              autocomplete="off"
              spellcheck="false"
              aria-describedby="lookup-answer"
              bind:value={identifier}
              oninput={() => (answer = null)}
            />
            <button type="submit" class="add primary" aria-disabled={isSearching}>{t(isSearching ? 'Recherche…' : 'Ajouter')}</button>
          </form>
          <button type="button" class="add" onclick={add}><Icon name="plus" size={14} /> {t('Nouvelle source')}</button>
          <button type="button" class="add" onclick={bibliography.import}><Icon name="import" size={14} /> {t('Importer un .bib')}</button>
        </div>
        <p id="lookup-answer" class={['answer', { wrong: answer?.isError }]} role="status">{answer && t(answer.text)}</p>
        <div class="scroll">
          {#if editor.sources.length}
            <table>
              <thead>
                <tr>
                  <th scope="col" style:width="26%">{t('Auteurs')}</th>
                  <th scope="col" style:width="38%">{t('Titre')}</th>
                  <th scope="col" style:width="9%">{t('Année')}</th>
                  <th scope="col" style:width="15%">{t('Type')}</th>
                  <th scope="col" style:width="12%">{t('Citée')}</th>
                </tr>
              </thead>
              <tbody>
                {#each shown as row (editor.sources.indexOf(row))}
                  {const count = $derived(editor.citationCounts.get(row.key))}
                  {const isSelected = $derived(row === source)}
                  <tr
                    aria-selected={isSelected}
                    tabindex={isSelected ? 0 : -1}
                    onclick={() => (bibliography.selected = row.key)}
                    ondblclick={bibliography.cite}
                    onkeydown={moveSelection}
                  >
                    <td>{familyNames(row.author).join(', ') || '—'}</td>
                    <td class="title">{row.title || t('Sans titre')}</td>
                    <td>{row.date?.slice(0, 4)}</td>
                    <td>{t(SOURCE_TYPES[row.type])}</td>
                    <td>
                      {#if count}{t('{count} fois', { count })}{:else}<span class="uncited">{t('Non citée')}</span>{/if}
                    </td>
                  </tr>
                {/each}
              </tbody>
            </table>
          {:else}
            <p class="nothing">
              {t("Aucune source pour l'instant. Ajoutez un livre, un article ou une page web, puis citez-le dans le texte. Depuis Zotero, exportez vos sources au format BibTeX, puis importez le fichier.")}
            </p>
          {/if}
        </div>
      </div>
      <aside aria-label={t('Source sélectionnée')} bind:this={form}>
        <div class="fields">
          <h3>{t('Source sélectionnée')}</h3>
          {#if source}
            <div class="field">
              {t('Type')}
              <Select
                label="Type"
                large
                options={types.map((type) => SOURCE_TYPES[type])}
                bind:value={
                  () => SOURCE_TYPES[source.type],
                  (label) => change({ type: types.find((type) => SOURCE_TYPES[type] === label)! })
                }
              />
            </div>
            <label class="field">
              {t('Auteurs, un par ligne')}
              <textarea
                rows={Math.min(5, Math.max(2, (source.author ?? '').split('\n').length))}
                placeholder={t('Nom, Prénom')}
                spellcheck="false"
                value={source.author ?? ''}
                oninput={(event) => change({ author: event.currentTarget.value })}
              ></textarea>
            </label>
            {#each SOURCE_FIELDS[source.type] as { field, label, placeholder, isDay, half } (field)}
              {const value = $derived(source[field] ?? '')}
              {const wrong = $derived(field === 'date' && value !== '' && !readDate(value))}
              <label class={['field', { half }]}>
                {t(label)}
                <input
                  type={isDay ? 'date' : 'text'}
                  placeholder={placeholder && t(placeholder)}
                  {value}
                  aria-invalid={wrong}
                  spellcheck="false"
                  onchange={(event) => changeField(field, event.currentTarget.value)}
                  oninput={(event) => change({ [field]: event.currentTarget.value })}
                />
                {#if wrong}<span class="wrong">{t('Écrivez une année, comme 2024.')}</span>{/if}
              </label>
            {/each}
            <label class="field">
              {t('Clé de citation')}
              <input
                type="text"
                class="key"
                value={source.key}
                spellcheck="false"
                onchange={(event) => {
                  change({ key: event.currentTarget.value.trim() })
                  // Une clé vide ou déjà prise est refusée : on remontre l'ancienne.
                  event.currentTarget.value = bibliography.selected!
                }}
              />
            </label>
            <button type="button" class="delete" onclick={() => remove(source)}>{t('Supprimer la source')}</button>
          {:else}
            <p>{t('Choisissez une source dans la liste, ou ajoutez-en une.')}</p>
          {/if}
        </div>
        {#if preview.length}
          <div class="preview">
            <span>{t('Rendu : {style}', { style: t(CITATION_STYLES[editor.settings.citationStyle]) })}</span>
            <div>
              {#each preview as { text, italic, bold, superscript }, i (i)}
                <svelte:element this={superscript ? 'sup' : 'span'} class={{ italic, bold }}>{text}</svelte:element>
              {/each}
            </div>
          </div>
        {/if}
      </aside>
    </div>
    <footer>
      <span>
        {t('{count} {count|source|sources}', { count: editor.sources.length })}{uncited ? ` · ${t('{count} {count|non citée|non citées}', { count: uncited })}` : ''}
      </span>
      <button type="button" onclick={() => bibliography.close()}>{t('Fermer')}</button>
      <button type="button" class="primary" disabled={!source || isBlank(source)} onclick={bibliography.cite}>
        {t(editor.citation ? 'Ajouter à la citation' : 'Citer dans le texte')}
      </button>
    </footer>
  </dialog>
{/if}

<style>
  dialog {
    display: flex;
    flex-direction: column;
    width: 1080px;
    max-width: calc(100vw - 32px);
    height: 680px;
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
  h3 {
    margin: 0;
    font: var(--ui-heading);
  }
  .body {
    display: flex;
    flex: 1;
    min-height: 0;
  }
  .list {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
  }
  .toolbar {
    display: flex;
    flex: none;
    gap: var(--space-3);
    padding: var(--space-4);
    border-bottom: 1px solid var(--line);
  }
  input,
  textarea {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    color: inherit;
    font: var(--ui-label);
    user-select: text;
    -webkit-user-select: text;
  }
  textarea {
    height: auto;
    padding: 5px var(--space-3);
    resize: none;
  }
  .search {
    position: relative;
    display: flex;
    flex: 1;
    align-items: center;
    color: var(--ink-muted);
  }
  .search :global(svg) {
    position: absolute;
    left: var(--space-3);
  }
  .search input {
    padding-left: 28px;
    color: var(--ink);
  }
  .lookup {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-2);
    font: var(--ui-label);
  }
  .lookup input {
    width: 160px;
  }
  .lookup button {
    width: 88px;
  }
  .answer {
    flex: none;
    margin: 0;
    padding: var(--space-3) var(--space-4);
    border-bottom: 1px solid var(--line);
    font: var(--ui-label);
  }
  .answer:empty {
    display: none;
  }
  .scroll {
    flex: 1;
    min-height: 0;
    overflow-y: auto;
  }
  table {
    width: 100%;
    border-collapse: separate;
    border-spacing: 0;
    table-layout: fixed;
    font: var(--ui-label);
  }
  th,
  td {
    padding: 7px 10px;
    overflow: hidden;
    border-bottom: 1px solid var(--line);
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  th {
    position: sticky;
    top: 0;
    background: var(--bg-panel);
    color: var(--ink-muted);
    font: 600 11px/14px var(--sans);
  }
  tbody tr:hover {
    background: var(--bg-hover);
  }
  tbody tr[aria-selected='true'] {
    background: var(--accent-soft);
  }
  tbody tr:focus-visible {
    outline-offset: -2px;
  }
  td.title {
    font: italic 13px/16px var(--doc);
  }
  .uncited {
    color: var(--warning-text);
  }
  .nothing {
    max-width: 340px;
    margin: 80px auto;
    color: var(--ink-muted);
    text-align: center;
  }
  aside {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 300px;
    border-left: 1px solid var(--line);
    background: var(--bg-panel);
    font: var(--ui-label);
  }
  .fields {
    display: flex;
    flex: 1;
    flex-flow: row wrap;
    align-content: flex-start;
    gap: 10px;
    min-height: 0;
    padding: 14px;
    overflow-y: auto;
  }
  .fields > * {
    width: 100%;
  }
  aside p {
    margin: 0;
    color: var(--ink-muted);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .fields .half {
    width: calc(50% - 5px);
  }
  .key {
    font-family: var(--mono);
  }
  [aria-invalid='true'] {
    border-color: var(--danger);
  }
  .wrong {
    color: var(--danger-text);
  }
  .preview {
    flex: none;
    max-height: 40%;
    padding: 10px 14px;
    overflow-y: auto;
    border-top: 1px solid var(--line);
  }
  .preview > span {
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  .preview div {
    margin-top: var(--space-2);
    overflow-wrap: anywhere;
    font: 14px/19px var(--doc);
    user-select: text;
    -webkit-user-select: text;
  }
  .italic {
    font-style: italic;
  }
  .bold {
    font-weight: bold;
  }
  sup {
    font-size: 0.7em;
    line-height: 0;
  }
  footer {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4) var(--space-5);
    border-top: 1px solid var(--line);
    background: var(--bg-panel);
  }
  footer span {
    flex: 1;
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  footer button,
  .add,
  .delete {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: var(--space-2);
    height: var(--size-control-lg);
    padding: 0 14px;
    border: 1px solid var(--line-strong);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  footer button:hover,
  .add:hover,
  .delete:hover {
    background: var(--bg-hover);
  }
  .delete {
    color: var(--danger-text);
  }
  .primary,
  .primary:hover,
  footer .primary:hover {
    border-color: var(--accent);
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  .primary:disabled,
  .primary[aria-disabled='true'] {
    opacity: 0.5;
  }
</style>
