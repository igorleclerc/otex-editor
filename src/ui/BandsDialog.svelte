<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
  import { isEmptyBand, SLOTS, slotText, type SlotKind } from '../editor/bands'
  import { editor } from '../editor/editor.svelte'
  import { FONTS } from '../editor/typography'
  import { bandsDialog } from '../state/bands.svelte'
  import IconButton from './IconButton.svelte'
  import Select from './Select.svelte'

  const PLACES = ['À gauche', 'Au centre', 'À droite']
  const BANDS = [
    { name: 'header', label: 'En-tête' },
    { name: 'footer', label: 'Pied de page' },
  ] as const
  const kinds = Object.keys(SLOTS) as SlotKind[]

  const draft = $derived(bandsDialog.draft)
  const values = $derived({
    title: editor.title ?? t('Titre du document'),
    chapter: editor.outline.find(({ level, title }) => level === 1 && title)?.title ?? t('Titre du chapitre'),
    page: 2,
    pages: Math.max(2, editor.layout.pages),
  })
</script>

{#if draft}
  <dialog
    aria-labelledby="bands-title"
    {@attach (element) => element.showModal()}
    oncancel={(event) => {
      event.preventDefault()
      bandsDialog.close()
    }}
  >
    <form
      onsubmit={(event) => {
        event.preventDefault()
        bandsDialog.save()
      }}
    >
      <header>
        <h2 id="bands-title">{t('En-tête et pied de page')}</h2>
        <IconButton label="Fermer" onclick={bandsDialog.close}><Icon name="x" size={14} /></IconButton>
      </header>
      <div class="body">
        <div class="page" aria-hidden="true" style:font-family={FONTS[editor.settings.font].css}>
          {#each BANDS as { name } (name)}
            <div class={['band', name, { rule: name === 'header' && draft.rule && !isEmptyBand(draft.header) }]}>
              {#each draft[name] as slot, i (i)}
                <span>{slotText(slot, values, editor.language)}</span>
              {/each}
            </div>
            {#if name === 'header'}
              <div class="text">
                {#each { length: 5 }, i (i)}<i></i>{/each}
              </div>
            {/if}
          {/each}
        </div>
        {#each BANDS as { name, label } (name)}
          <fieldset>
            <legend>{t(label)}</legend>
            {#each draft[name] as slot, i (i)}
              <div class="slot">
                <span aria-hidden="true">{t(PLACES[i])}</span>
                <Select
                  label="{t(label)}, {t(PLACES[i]).toLowerCase()}"
                  large
                  options={Object.values(SLOTS)}
                  bind:value={
                    () => SLOTS[slot.show], (chosen) => (slot.show = kinds.find((kind) => SLOTS[kind] === chosen) ?? 'none')
                  }
                />
                {#if slot.show === 'text'}
                  <input
                    type="text"
                    aria-label="{t(label)}, {t('texte')} {t(PLACES[i]).toLowerCase()}"
                    placeholder={t('Votre texte')}
                    maxlength="80"
                    bind:value={() => slot.text ?? '', (text) => (slot.text = text)}
                  />
                {/if}
              </div>
            {/each}
          </fieldset>
        {/each}
        <label class="check">
          <input type="checkbox" bind:checked={draft.rule} />
          {t("Tracer un filet sous l'en-tête")}
        </label>
        <p>{t("La page de garde n'a ni en-tête ni pied de page.")}</p>
      </div>
      <footer>
        <button type="button" onclick={bandsDialog.close}>{t('Annuler')}</button>
        <button type="submit" class="primary">{t('Appliquer')}</button>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    width: 640px;
    padding: 0;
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
  header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    height: 40px;
    padding: 0 var(--space-3) 0 var(--space-5);
    border-bottom: 1px solid var(--line);
  }
  h2 {
    margin: 0;
    font: var(--ui-title);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
    padding: var(--space-5);
  }
  .page {
    display: flex;
    flex-direction: column;
    gap: var(--space-4);
    padding: var(--space-4) var(--space-6);
    border: 1px solid var(--line);
    background: var(--page);
    color: var(--page-ink);
    font-size: 13px;
    line-height: 18px;
  }
  .band {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4);
    min-height: 23px;
    padding-bottom: var(--space-2);
    border-bottom: 1px solid transparent;
  }
  .band.rule {
    border-color: var(--page-ink);
  }
  .band span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .band span:nth-child(2) {
    text-align: center;
  }
  .band span:nth-child(3) {
    text-align: right;
  }
  .text {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }
  .text i {
    height: 4px;
    background: #dadada;
  }
  .text i:last-child {
    width: 60%;
  }
  fieldset {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4);
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: var(--space-3);
    padding: 0;
    font: var(--ui-heading);
  }
  .slot {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .slot > span {
    color: var(--ink-muted);
  }
  .slot input {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    user-select: text;
    -webkit-user-select: text;
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .check input {
    accent-color: var(--accent);
  }
  p {
    margin: 0;
    color: var(--ink-muted);
  }
  footer {
    display: flex;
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
</style>
