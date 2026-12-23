<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { settings, type Theme } from '../state/settings.svelte'
  import { spelling } from '../state/spelling.svelte'
  import IconButton from './IconButton.svelte'
  import Icon from './icons/Icon.svelte'
  import Select from './Select.svelte'
  import { ICON_SETS, type IconName } from './icons/sets'

  const THEMES: { id: Theme; label: string }[] = [
    { id: 'light', label: 'Clair' },
    { id: 'dark', label: 'Sombre' },
    { id: 'system', label: 'Comme le système' },
  ]
  const LANGUAGES = { system: 'Celle du système', fr: 'Français##name', en: 'English' } as const
  const languages = Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]
  const SAMPLES: IconName[] = ['save', 'search', 'image', 'table', 'book-marked']
  const close = () => (settings.isOpen = false)
</script>

{#if settings.isOpen}
  <dialog aria-labelledby="settings-title" {@attach (element) => element.showModal()} onclose={close}>
    <header>
      <h2 id="settings-title">{t('Réglages')}</h2>
      <IconButton label="Fermer" onclick={close}><Icon name="x" size={14} /></IconButton>
    </header>
    <div class="body">
      <section>
        <h3>{t('Apparence')}</h3>
        <fieldset>
          <legend>{t('Thème')}</legend>
          <div class="themes">
            {#each THEMES as { id, label } (id)}
              <label class="choice">
                <input type="radio" name="theme" checked={settings.theme === id} onchange={() => settings.set({ theme: id })} />
                {t(label)}
              </label>
            {/each}
          </div>
        </fieldset>
        <label class="check">
          <input type="checkbox" checked={settings.darkPage} onchange={(event) => settings.set({ darkPage: event.currentTarget.checked })} />
          <span>
            {t('Page sombre en thème sombre')}
            <small>{t("Sinon, la page reste blanche comme le papier. Le PDF n'est jamais modifié.")}</small>
          </span>
        </label>
        <fieldset>
          <legend>{t('Icônes')}</legend>
          <div class="sets">
            {#each ICON_SETS as { id, label } (id)}
              <label class="choice set">
                <input type="radio" name="icons" checked={settings.icons === id} onchange={() => settings.set({ icons: id })} />
                <span>{label}</span>
                <span class="samples">{#each SAMPLES as name (name)}<Icon {name} set={id} size={18} />{/each}</span>
              </label>
            {/each}
          </div>
        </fieldset>
      </section>
      <section>
        <h3>{t('Langue')}</h3>
        <div class="language">
          <Select
            label="Langue de l'interface"
            large
            options={Object.values(LANGUAGES)}
            bind:value={
              () => LANGUAGES[settings.language],
              (label) => settings.set({ language: languages.find((id) => LANGUAGES[id] === label)! })
            }
          />
        </div>
        <small>{t('Celle des nouveaux documents aussi. Chaque document garde ensuite la sienne, que vous choisissez en bas de la fenêtre.')}</small>
      </section>
      <section>
        <h3>{t('Orthographe')}</h3>
        <label class="check">
          <input type="checkbox" checked={settings.spelling} onchange={(event) => settings.set({ spelling: event.currentTarget.checked })} />
          <span>
            {t('Souligner les mots mal écrits')}
            <small>{t('Dans la langue du document. Un clic droit sur le mot propose des corrections.')}</small>
          </span>
        </label>
        {#if spelling.words.length}
          <fieldset>
            <legend>{t('Votre dictionnaire')}</legend>
            <ul class="words">
              {#each spelling.words as word (word)}
                <li>
                  {word}
                  <button type="button" aria-label={t('Retirer « {word} »', { word })} onclick={() => spelling.forget(word)}><Icon name="x" size={12} /></button>
                </li>
              {/each}
            </ul>
          </fieldset>
        {/if}
      </section>
      <section>
        <h3>{t('Enregistrement')}</h3>
        <label class="check">
          <input type="checkbox" checked={settings.autosave} onchange={(event) => settings.set({ autosave: event.currentTarget.checked })} />
          <span>
            {t('Enregistrer automatiquement')}
            <small>
              {t('Écrit dans le fichier dès que vous faites une pause. Sans cela, OTex garde tout de même une copie de secours, proposée après un arrêt brutal.')}
            </small>
          </span>
        </label>
      </section>
    </div>
  </dialog>
{/if}

<style>
  .language {
    width: 220px;
  }
  dialog {
    width: 520px;
    padding: 0;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
    font: var(--ui-body);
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
  h2,
  h3 {
    margin: 0;
    font: var(--ui-title);
  }
  h3 {
    font: var(--ui-heading);
  }
  .body {
    display: flex;
    flex-direction: column;
    gap: var(--space-6);
    padding: var(--space-5);
  }
  section {
    display: flex;
    flex-direction: column;
    gap: var(--space-5);
  }
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: var(--space-3);
    padding: 0;
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .themes {
    display: flex;
    gap: var(--space-5);
  }
  .sets {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: var(--space-3);
  }
  .choice,
  .check {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .check {
    align-items: flex-start;
  }
  .check input {
    margin-top: 2px;
  }
  input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .set {
    flex-wrap: wrap;
    padding: 10px var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  .set:hover {
    background: var(--bg-hover);
  }
  .set:has(:checked) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .samples {
    display: flex;
    flex-basis: 100%;
    gap: var(--space-4);
    padding-left: 21px;
    color: var(--ink-muted);
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    max-height: 96px;
    margin: 0;
    padding: 0;
    overflow-y: auto;
    list-style: none;
  }
  .words li {
    display: flex;
    align-items: center;
    gap: var(--space-1);
    padding: 1px var(--space-1) 1px var(--space-3);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  .words button {
    display: flex;
    padding: 3px;
    color: var(--ink-muted);
  }
  small {
    display: block;
    margin-top: var(--space-1);
    color: var(--ink-muted);
    font: var(--ui-label);
  }
</style>
