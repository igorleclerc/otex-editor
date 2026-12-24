<script lang="ts">
  import { credits } from 'virtual:icons'
  import { version } from '../../../package.json'
  import { editor } from '../../editor/editor.svelte'
  import { t } from '../../i18n/index.svelte'
  import { ACCENTS } from '../../state/accent'
  import { settings, type Theme } from '../../state/settings.svelte'
  import { spelling } from '../../state/spelling.svelte'
  import IconButton from '../IconButton.svelte'
  import Icon from '../icons/Icon.svelte'
  import { ICON_SETS, LOOKS, type IconName } from '../icons/names'
  import { documentation, REPOSITORY } from '../links'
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
  const links = $derived([
    { label: 'Documentation', url: documentation() },
    { label: 'Nouveautés', url: documentation('changelog') },
    { label: 'Signaler un problème', url: `${REPOSITORY}/issues` },
    { label: 'Code source', url: REPOSITORY },
  ])

  const PARTS = [
    { label: 'Auteur', value: 'igorleclerc, avec Claude' },
    { label: 'Moteur LaTeX', value: 'Tectonic' },
    { label: 'Équations', value: 'MathLive' },
    { label: 'Polices', value: 'Latin Modern et TeX Gyre' },
  ]
  const isCustom = $derived(!ACCENTS.some(({ color }) => color === settings.accent))
  /** Une recherche comme « solar » ne garde que ces séries. */
  const named = $derived(view.isSearching ? ICON_SETS.filter(({ label }) => view.matches(label)) : [])
  const shownSets = $derived(named.length ? named : ICON_SETS)
  const looks = $derived(
    Object.entries(LOOKS)
      .map(([look, name]) => ({ look, name, sets: shownSets.filter((set) => set.look === look) }))
      .filter(({ sets }) => sets.length > 0),
  )

  function typeAccent(input: HTMLInputElement) {
    const typed = input.value.trim().replace(/^#?/, '#').toLowerCase()
    const color = /^#[\da-f]{3}$/.test(typed) ? typed.replace(/[\da-f]/g, '$&$&') : typed
    if (/^#[\da-f]{6}$/.test(color)) settings.set({ accent: color })
    input.value = settings.accent
  }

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
            <Setting label="Réglages d'origine" description="Remet tous les réglages comme à l'installation. Vos documents et votre dictionnaire ne changent pas.">
              <button type="button" class="action" disabled={settings.isDefault} onclick={settings.reset}>{t('Rétablir##reset')}</button>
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
            <Setting
              label="Couleur principale"
              description="Celle des boutons et de la sélection. OTex l'ajuste pour qu'elle reste lisible. Vos documents ne changent pas."
              keywords={ACCENTS.map(({ label }) => t(label))}
              wide
            >
              <div class="accents" role="radiogroup" aria-label={t('Couleur principale')}>
                {#each ACCENTS as { color, label } (color)}
                  <label class="swatch" title={t(label)} style:--swatch={color}>
                    <input type="radio" name="accent" aria-label={t(label)} checked={settings.accent === color} onchange={() => settings.set({ accent: color })} />
                  </label>
                {/each}
                <span class={['custom', { chosen: isCustom }]}>
                  <input
                    type="color"
                    aria-label={t('Choisir une autre couleur')}
                    title={t('Choisir une autre couleur')}
                    value={settings.accent}
                    oninput={(event) => settings.set({ accent: event.currentTarget.value.toLowerCase() })}
                  />
                  <input
                    type="text"
                    aria-label={t('Code de la couleur')}
                    spellcheck="false"
                    maxlength="7"
                    value={settings.accent}
                    onchange={(event) => typeAccent(event.currentTarget)}
                  />
                </span>
              </div>
            </Setting>
            <Setting label="Page sombre en thème sombre" description="Sinon, la page reste blanche comme le papier. Le PDF n'est jamais modifié.">
              <Switch label="Page sombre en thème sombre" checked={settings.darkPage} onchange={(darkPage) => settings.set({ darkPage })} />
            </Setting>
          </Section>

          <Section id="icons">
            <Setting label="Série d'icônes" description="Change toutes les icônes de l'application." keywords={ICON_SETS.map(({ label }) => label)} wide>
              {#each looks as { look, name, sets } (look)}
                <h4 id="look-{look}">{t(name)}</h4>
                <div class="sets" role="radiogroup" aria-labelledby="look-{look}">
                  {#each sets as { id, label } (id)}
                    <label class="card">
                      <span class="name">
                        <input type="radio" name="icons" checked={settings.icons === id} onchange={() => settings.set({ icons: id })} />
                        {label}
                      </span>
                      <span class="samples">{#each SAMPLES as name (name)}<Icon {name} set={id} size={18} />{/each}</span>
                    </label>
                  {/each}
                </div>
              {/each}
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
            {#each PARTS as { label, value } (label)}
              <Setting {label}><span class="value">{t(value)}</span></Setting>
            {/each}
            <Setting label="Liens" keywords={links.map(({ label }) => t(label))}>
              <div class="links">
                {#each links as { label, url } (label)}
                  <button type="button" title={url} onclick={() => editor.openLink(url)}>{t(label)}</button>
                {/each}
              </div>
            </Setting>
            <Setting label="Auteurs des icônes" description="Les dessins de Solar ont été retouchés par Icons D2." keywords={credits.map(({ name }) => name)} wide>
              <ul class="credits">
                {#each credits as { name, author, license, url, licenseUrl } (name)}
                  <li><button type="button" title={url} onclick={() => editor.openLink(url)}>{name}</button><span>{author}</span><button type="button" title={licenseUrl} onclick={() => editor.openLink(licenseUrl)}>{license}</button></li>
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
  h4 {
    margin: var(--space-2) 0 0;
    color: var(--ink-muted);
    font: var(--ui-label);
    font-weight: 600;
  }
  .accents {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: var(--space-4);
  }
  .swatch input {
    display: block;
    width: 26px;
    height: 26px;
    margin: 0;
    appearance: none;
    -webkit-appearance: none;
    border: 3px solid var(--bg-raised);
    border-radius: 50%;
    background: var(--swatch);
    box-shadow: 0 0 0 1px var(--line);
  }
  .swatch input:hover {
    box-shadow: 0 0 0 1px var(--line-strong);
  }
  .swatch input:checked,
  .custom.chosen input[type='color'] {
    box-shadow: 0 0 0 2px var(--ink);
  }
  .custom {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding-left: var(--space-4);
    border-left: 1px solid var(--line);
  }
  .custom input[type='color'] {
    width: 34px;
    height: 26px;
    padding: 0;
    overflow: hidden;
    border: 0;
    border-radius: var(--radius-md);
    background: none;
  }
  .custom input[type='color']::-webkit-color-swatch-wrapper {
    padding: 0;
  }
  .custom input[type='color']::-webkit-color-swatch {
    border: 0;
    border-radius: var(--radius-md);
  }
  .custom input[type='text'] {
    box-sizing: border-box;
    width: 80px;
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
  .action {
    flex: none;
    height: var(--size-control-lg);
    padding: 0 var(--space-4);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
  }
  .action:hover:enabled {
    background: var(--bg-hover);
  }
  .action:disabled {
    opacity: 0.4;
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
    grid-template-columns: 1fr 1fr 88px;
  }
</style>
