<script lang="ts">
  import { credits } from 'virtual:icons'
  import { version } from '../../../package.json'
  import { editor } from '../../editor/editor.svelte'
  import { language, t } from '../../i18n/index.svelte'
  import { settings, type Theme } from '../../state/settings.svelte'
  import { spelling } from '../../state/spelling.svelte'
  import IconButton from '../IconButton.svelte'
  import Icon from '../icons/Icon.svelte'
  import { ICON_SETS, type IconName } from '../icons/names'
  import Select from '../Select.svelte'
  import Section from './Section.svelte'
  import Setting from './Setting.svelte'
  import Switch from './Switch.svelte'
  import { SECTIONS, view } from './view.svelte'

  const THEMES: { id: Theme; label: string }[] = [
    { id: 'light', label: 'Clair' },
    { id: 'dark', label: 'Sombre' },
    { id: 'system', label: 'Comme le système' },
  ]
  const LANGUAGES = { system: 'Celle du système', fr: 'Français##name', en: 'English' } as const
  const languages = Object.keys(LANGUAGES) as (keyof typeof LANGUAGES)[]
  const SAMPLES: IconName[] = ['save', 'folder-open', 'undo-2', 'image', 'table', 'sigma', 'book-marked', 'settings']
  const LICENSE = 'GNU GPL 3'
  const REPOSITORY = 'https://github.com/igorleclerc/otex-editor'
  const site = $derived(`https://igorleclerc.github.io/otex-editor/${language() === 'fr' ? 'fr/' : ''}`)
  const links = $derived([
    { label: 'Documentation', url: site },
    { label: 'Nouveautés', url: `${site}changelog` },
    { label: 'Signaler un problème', url: `${REPOSITORY}/issues` },
    { label: 'Code source', url: REPOSITORY },
  ])

  const close = () => {
    settings.isOpen = false
    view.query = ''
  }
</script>

{#if settings.isOpen}
  <dialog
    aria-labelledby="settings-title"
    tabindex="-1"
    {@attach (element) => {
      element.showModal()
      element.focus()
    }}
    onclose={close}
  >
    <header>
      <h2 id="settings-title">{t('Réglages')}</h2>
      <IconButton label="Fermer" onclick={close}><Icon name="x" size={14} /></IconButton>
    </header>
    <div class="body">
      <nav aria-label={t('Rubriques')}>
        <div class="search">
          <Icon name="search" size={14} />
          <input type="search" placeholder={t('Rechercher un réglage')} aria-label={t('Rechercher un réglage')} bind:value={view.query} />
        </div>
        {#each SECTIONS as { id, label, icon } (id)}
          <button type="button" aria-current={!view.isSearching && view.section === id ? 'true' : undefined} onclick={() => view.open(id)}>
            <Icon name={icon} size={16} />
            {t(label)}
          </button>
        {/each}
      </nav>
      <!-- Une autre rubrique commence toujours en haut. -->
      {#key view.isSearching ? '' : view.section}
        <div class="content">
          <Section id="general">
            <Setting
              label="Langue de l'interface"
              description="Celle des nouveaux documents aussi. Chaque document garde ensuite la sienne, que vous choisissez en bas de la fenêtre."
              keywords={['Français', 'English']}
            >
              <Select
                label="Langue de l'interface"
                large
                width="180px"
                options={Object.values(LANGUAGES)}
                bind:value={
                  () => LANGUAGES[settings.language],
                  (label) => settings.set({ language: languages.find((id) => LANGUAGES[id] === label)! })
                }
              />
            </Setting>
            <Setting
              label="Enregistrer automatiquement"
              description="Écrit dans le fichier dès que vous faites une pause. Sans cela, OTex garde tout de même une copie de secours, proposée après un arrêt brutal."
            >
              <Switch label="Enregistrer automatiquement" checked={settings.autosave} onchange={(autosave) => settings.set({ autosave })} />
            </Setting>
          </Section>

          <Section id="appearance">
            <Setting label="Thème" keywords={THEMES.map(({ label }) => t(label))} wide>
              <div class="themes" role="radiogroup" aria-label={t('Thème')}>
                {#each THEMES as { id, label } (id)}
                  <label class="card theme">
                    <span class="preview" aria-hidden="true">
                      {#each id === 'system' ? ['light', 'dark'] : [id] as shade (shade)}
                        <span class="window" data-shade={shade}><span class="bar"></span><span class="sheet"></span></span>
                      {/each}
                    </span>
                    <span class="name">
                      <input type="radio" name="theme" checked={settings.theme === id} onchange={() => settings.set({ theme: id })} />
                      {t(label)}
                    </span>
                  </label>
                {/each}
              </div>
            </Setting>
            <Setting label="Page sombre en thème sombre" description="Sinon, la page reste blanche comme le papier. Le PDF n'est jamais modifié.">
              <Switch label="Page sombre en thème sombre" checked={settings.darkPage} onchange={(darkPage) => settings.set({ darkPage })} />
            </Setting>
          </Section>

          <Section id="icons">
            <Setting label="Série d'icônes" description="Change toutes les icônes de l'application." keywords={ICON_SETS.map(({ label }) => label)} wide>
              <div class="sets" role="radiogroup" aria-label={t("Série d'icônes")}>
                {#each ICON_SETS as { id, label } (id)}
                  <label class="card">
                    <span class="name">
                      <input type="radio" name="icons" checked={settings.icons === id} onchange={() => settings.set({ icons: id })} />
                      {label}
                    </span>
                    <span class="samples">{#each SAMPLES as name (name)}<Icon {name} set={id} size={18} />{/each}</span>
                  </label>
                {/each}
              </div>
            </Setting>
          </Section>

          <Section id="spelling">
            <Setting label="Souligner les mots mal écrits" description="Dans la langue du document. Un clic droit sur le mot propose des corrections.">
              <Switch label="Souligner les mots mal écrits" checked={settings.spelling} onchange={(value) => settings.set({ spelling: value })} />
            </Setting>
            <Setting
              label="Votre dictionnaire"
              description={spelling.words.length ? '' : "Un clic droit sur un mot inconnu l'ajoute ici."}
              wide={spelling.words.length > 0}
            >
              {#if spelling.words.length}
                <ul class="words">
                  {#each spelling.words as word (word)}
                    <li>
                      {word}
                      <button type="button" aria-label={t('Retirer « {word} »', { word })} onclick={() => spelling.forget(word)}><Icon name="x" size={12} /></button>
                    </li>
                  {/each}
                </ul>
              {/if}
            </Setting>
          </Section>

          <Section id="about">
            <Setting label="Version" keywords={['OTex Editor']}><span class="value">{version}</span></Setting>
            <Setting label="Licence" description="Un logiciel libre : chacun peut l'utiliser, l'étudier et le modifier."><span class="value">{LICENSE}</span></Setting>
            <Setting label="Liens" keywords={links.map(({ label }) => t(label))}>
              <div class="links">
                {#each links as { label, url } (label)}
                  <button type="button" title={url} onclick={() => editor.openLink(url)}>{t(label)}</button>
                {/each}
              </div>
            </Setting>
            <Setting label="Auteurs des icônes" keywords={credits.map(({ name }) => name)} wide>
              <ul class="credits">
                {#each credits as { name, author, license, url } (name)}
                  <li><button type="button" title={url} onclick={() => editor.openLink(url)}>{name}</button><span>{author}</span><span>{license}</span></li>
                {/each}
              </ul>
            </Setting>
          </Section>
          <p class="nothing">{t('Aucun réglage ne correspond.')}</p>
        </div>
      {/key}
    </div>
  </dialog>
{/if}

<style>
  dialog {
    width: 860px;
    max-width: calc(100vw - 32px);
    height: 620px;
    max-height: calc(100vh - 32px);
    padding: 0;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
    box-shadow: var(--shadow-popover);
    color: var(--ink);
    font: var(--ui-body);
  }
  dialog[open] {
    display: flex;
    flex-direction: column;
  }
  dialog::backdrop {
    background: rgba(0, 0, 0, 0.32);
  }
  header {
    display: flex;
    flex: none;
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
    flex: 1;
    min-height: 0;
  }
  nav {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 2px;
    width: 208px;
    padding: var(--space-4);
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  nav button {
    display: flex;
    flex: none;
    align-items: center;
    gap: var(--space-3);
    height: 30px;
    padding: 0 var(--space-3);
    border-radius: var(--radius-md);
    text-align: left;
  }
  nav button:hover {
    background: var(--bg-hover);
  }
  nav button[aria-current] {
    background: var(--accent-soft);
  }
  .search {
    position: relative;
    display: flex;
    flex: none;
    align-items: center;
    margin-bottom: var(--space-3);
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
  .content {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-6);
    min-width: 0;
    padding: var(--space-5) var(--space-6);
    overflow-y: auto;
  }
  .nothing {
    margin: 0;
    color: var(--ink-muted);
  }
  .content:has(:global(.setting)) .nothing {
    display: none;
  }
  .themes,
  .sets {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: var(--space-4);
  }
  .sets {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-3);
  }
  .card {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    padding: 10px var(--space-4);
    border: 1px solid var(--line);
    border-radius: var(--radius-md);
  }
  .card:hover {
    background: var(--bg-hover);
  }
  .card:has(:checked) {
    border-color: var(--accent);
    background: var(--accent-soft);
  }
  .name {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .name input {
    flex: none;
    margin: 0;
    accent-color: var(--accent);
  }
  .samples {
    display: flex;
    justify-content: space-between;
    padding-left: 21px;
    color: var(--ink-muted);
  }
  /* Une petite fenêtre dans chaque thème, dont les couleurs ne suivent donc pas le thème actuel. */
  .preview {
    display: flex;
    height: 72px;
    overflow: hidden;
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
  }
  .window {
    position: relative;
    flex: 1;
    background: #e4e4e4;
  }
  .window[data-shade='dark'] {
    background: #151515;
  }
  .bar {
    position: absolute;
    inset: 0 0 auto;
    height: 14px;
    background: #fafafa;
  }
  [data-shade='dark'] .bar {
    background: #333333;
  }
  .sheet {
    position: absolute;
    inset: 24px 28% 0;
    background: #ffffff;
  }
  .words {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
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
  .value {
    color: var(--ink-muted);
  }
  .links {
    display: flex;
    flex-wrap: wrap;
    justify-content: flex-end;
    gap: var(--space-2) var(--space-5);
  }
  .links button,
  .credits button {
    padding: 0;
    color: var(--accent);
    text-align: left;
  }
  .links button:hover,
  .credits button:hover {
    text-decoration: underline;
  }
  .credits {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: 0;
    padding: 0;
    color: var(--ink-muted);
    list-style: none;
  }
  .credits li {
    display: grid;
    grid-template-columns: 1fr 1fr 80px;
  }
</style>
