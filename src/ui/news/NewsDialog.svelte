<script lang="ts">
  import { version as installed } from '../../../package.json'
  import english from '../../../docs/changelog.md?raw'
  import french from '../../../docs/fr/changelog.md?raw'
  import { language, t } from '../../i18n/index.svelte'
  import { session } from '../../state/document.svelte'
  import { news } from '../../state/news.svelte'
  import { ui } from '../../state/ui.svelte'
  import Icon from '../icons/Icon.svelte'
  import IconButton from '../IconButton.svelte'
  import Shortcut from '../Shortcut.svelte'
  import { readChangelog } from './changelog'
  import Drawing from './Drawing.svelte'
  import { HIGHLIGHTS } from './highlights'

  const releases = $derived(readChangelog(language() === 'fr' ? french : english))
  let chosen = $state<string | null>(null)
  const release = $derived(releases.find(({ version }) => version === chosen) ?? releases[0])
  const highlights = $derived(HIGHLIGHTS[release.version] ?? [])
  /** Les grandes nouveautés sont déjà montrées avec leur dessin. */
  const groups = $derived(
    release.groups
      .map(({ title, changes }, i) => ({ title, changes: i ? changes : changes.slice(highlights.length) }))
      .filter(({ changes }) => changes.length),
  )

  $effect(() => {
    if (news.isOpen) chosen = null
  })
  // Sur Mac, le Finder peut demander un document pendant que la fenêtre est là.
  $effect(() => {
    if (news.isWelcome && (!ui.homeOpen || session.opening !== null)) news.close()
  })
</script>

{#if news.isOpen}
  <dialog
    aria-labelledby="news-title"
    {@attach (element) => {
      element.showModal()
      element.querySelector<HTMLElement>('.primary')?.focus()
    }}
    oncancel={(event) => {
      event.preventDefault()
      news.close()
    }}
  >
    <header>
      <h2 id="news-title">{t('Nouveautés')}</h2>
      <IconButton label="Fermer" onclick={news.close}><Icon name="x" size={14} /></IconButton>
    </header>
    <div class="body">
      <nav aria-label={t('Versions')}>
        {#each releases as { version } (version)}
          <button type="button" aria-current={version === release.version ? 'true' : undefined} onclick={() => (chosen = version)}>
            {t('Version {version}', { version })}
            {#if version === installed}<small>{t('Votre version')}</small>{/if}
          </button>
        {/each}
      </nav>
      {#key release.version}
        <!-- svelte-ignore a11y_no_noninteractive_tabindex (une longue liste défile au clavier) -->
        <div class="changes" role="region" aria-labelledby="news-version" tabindex="0">
          <h3 id="news-version">
            {release.version === installed && news.isWelcome
              ? t('OTex {version} est installé', { version: installed })
              : t('Version {version}', { version: release.version })}
          </h3>
          {#each highlights as { drawing, title, text, menu, shortcut } (title)}
            <section class="highlight">
              <Drawing name={drawing} />
              <div>
                <h4>{t(title)}</h4>
                <p>{t(text)}</p>
                {#if menu}<p class="where">{menu.map((name) => t(name)).join(' > ')}{#if shortcut}<Shortcut keys={shortcut} />{/if}</p>{/if}
              </div>
            </section>
          {/each}
          {#each groups as { title, changes }, i (i)}
            <section>
              {#if title || highlights.length}<h4>{title || t('Aussi dans cette version')}</h4>{/if}
              <ul>
                {#each changes as pieces, i (i)}
                  <li>
                    {#each pieces as { kind, text }, i (i)}{#if kind === 'keys'}<Shortcut keys={text} />{:else if kind === 'strong'}<b>{text}</b>{:else if kind === 'code'}<code>{text}</code>{:else}{text}{/if}{/each}
                  </li>
                {/each}
              </ul>
            </section>
          {/each}
        </div>
      {/key}
    </div>
    <footer>
      <span>{t('À retrouver dans le menu Aide > Nouveautés…')}</span>
      <button type="button" class="primary" onclick={news.close}>{t('Continuer')}</button>
    </footer>
  </dialog>
{/if}

<style>
  dialog {
    flex-direction: column;
    width: 780px;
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
  dialog[open] {
    display: flex;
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
  nav {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-1);
    width: 172px;
    padding: var(--space-4) var(--space-3);
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  nav button {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: var(--space-1);
    padding: var(--space-3) var(--space-4);
    text-align: left;
  }
  nav button:hover {
    background: var(--bg-hover);
  }
  nav button[aria-current] {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  small {
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  .changes {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 18px;
    min-width: 0;
    padding: 20px var(--space-6);
    overflow-y: auto;
  }
  .changes:focus-visible {
    outline-offset: -2px;
  }
  .changes > * {
    flex: none;
  }
  h3 {
    margin: 0;
    font: 600 20px/28px var(--sans);
  }
  h4 {
    margin: 0;
    font: 600 14px/20px var(--sans);
  }
  .highlight {
    display: flex;
    align-items: center;
    gap: 20px;
  }
  .highlight div {
    display: flex;
    flex-direction: column;
    gap: 6px;
    min-width: 0;
  }
  p {
    margin: 0;
    color: var(--ink-muted);
    line-height: 19px;
  }
  .where {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font: var(--ui-label);
  }
  ul {
    display: flex;
    flex-direction: column;
    gap: 10px;
    margin: 0;
    padding-left: 18px;
    line-height: 20px;
  }
  h4 + ul {
    margin-top: 10px;
  }
  code {
    font: var(--code);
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
  .primary {
    height: var(--size-control-lg);
    padding: 0 14px;
    background: var(--accent);
    color: var(--on-accent);
    font: var(--ui-label);
    font-weight: 600;
  }
  .primary:focus-visible {
    outline-offset: 2px;
  }
</style>
