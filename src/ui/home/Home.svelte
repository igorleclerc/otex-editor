<script lang="ts">
  import { invoke, isTauri } from '@tauri-apps/api/core'
  import ArrowLeft from '@lucide/svelte/icons/arrow-left'
  import Clock from '@lucide/svelte/icons/clock'
  import FolderOpen from '@lucide/svelte/icons/folder-open'
  import House from '@lucide/svelte/icons/house'
  import LayoutTemplate from '@lucide/svelte/icons/layout-template'
  import Moon from '@lucide/svelte/icons/moon'
  import Plus from '@lucide/svelte/icons/plus'
  import Sun from '@lucide/svelte/icons/sun'
  import { version } from '../../../package.json'
  import { FEATURED, SECTORS, type TemplateId } from '../../editor/templates'
  import { session } from '../../state/document.svelte'
  import { recent } from '../../state/recent.svelte'
  import { ui, type HomeView } from '../../state/ui.svelte'
  import { keys } from '../platform'
  import RecentCard from './RecentCard.svelte'
  import RecentTable from './RecentTable.svelte'
  import TemplateCard from './TemplateCard.svelte'

  const icon = { size: 16, strokeWidth: 1.5, 'aria-hidden': true } as const
  const views: { id: HomeView; label: string; Icon: typeof House }[] = [
    { id: 'home', label: 'Accueil', Icon: House },
    { id: 'templates', label: 'Modèles', Icon: LayoutTemplate },
    { id: 'recent', label: 'Récents', Icon: Clock },
  ]

  let isLatexReady = $state(true)
  if (isTauri()) void invoke<boolean>('is_latex_ready').then((ready) => (isLatexReady = ready !== false))
</script>

{#snippet cards(templates: TemplateId[])}
  <div class="templates">
    {#each templates as id (id)}
      <TemplateCard {id} onclick={() => session.createFrom(id)} />
    {/each}
  </div>
{/snippet}

<div class="home">
  <nav aria-label="Accueil">
    <div class="brand">
      <span class="logo" aria-hidden="true">OT</span>
      <span><b>OTex Editor</b><small>Version {version}</small></span>
    </div>
    {#if session.isActive}
      <button type="button" class="item back" onclick={session.leaveHome}><ArrowLeft {...icon} />Revenir au document</button>
    {/if}
    <button type="button" class="new" onclick={session.create}><Plus {...icon} />Nouveau document<small>{keys('Ctrl+N')}</small></button>
    <button type="button" class="open" onclick={session.open}><FolderOpen {...icon} />Ouvrir…</button>
    <h2>Bibliothèque</h2>
    {#each views as { id, label, Icon } (id)}
      <button
        type="button"
        class="item"
        aria-current={ui.homeView === id ? 'page' : undefined}
        onclick={() => (ui.homeView = id)}
      >
        <Icon {...icon} />{label}
        {#if id === 'recent' && recent.documents.length}<small>{recent.documents.length}</small>{/if}
      </button>
    {/each}
    <div class="engine">
      <b class={{ ready: isLatexReady }}>{isLatexReady ? 'Moteur LaTeX prêt' : 'Moteur LaTeX incomplet'}</b>
      <small>{isLatexReady ? 'Les PDF se créent sans connexion.' : 'Le premier PDF demandera une connexion.'}</small>
    </div>
    <button type="button" class="item" onclick={() => ui.setTheme(ui.theme === 'light' ? 'dark' : 'light')}>
      {#if ui.theme === 'light'}<Moon {...icon} />Thème sombre{:else}<Sun {...icon} />Thème clair{/if}
    </button>
  </nav>

  <main>
    {#if ui.homeView === 'home'}
      <section>
        <header>
          <h1>Nouveau document</h1>
          <button type="button" class="link" onclick={() => (ui.homeView = 'templates')}>Tous les modèles</button>
        </header>
        <p>Choisissez un modèle : la page de garde, les titres et la mise en page sont déjà en place.</p>
        {@render cards(FEATURED)}
      </section>
      <section>
        <header>
          <h2>Récents</h2>
          {#if recent.documents.length > 3}
            <button type="button" class="link" onclick={() => (ui.homeView = 'recent')}>Tout afficher</button>
          {/if}
        </header>
        {#if recent.documents.length}
          <div class="recent">
            {#each recent.documents.slice(0, 3) as document (document.path)}<RecentCard {document} />{/each}
          </div>
        {:else}
          <p class="empty">Les documents que vous enregistrez ou ouvrez apparaîtront ici.</p>
        {/if}
      </section>
      {#if recent.documents.length}
        <section>
          <header><h2>Derniers éléments ouverts</h2></header>
          <RecentTable documents={recent.documents.slice(0, 5)} />
        </section>
      {/if}
    {:else if ui.homeView === 'templates'}
      <h1>Modèles</h1>
      {#each SECTORS as [label, templates] (label)}
        <section>
          <header><h2>{label}</h2></header>
          {@render cards(templates)}
        </section>
      {/each}
    {:else}
      <h1>Récents</h1>
      {#if recent.documents.length}
        <RecentTable documents={recent.documents} />
      {:else}
        <p class="empty">Les documents que vous enregistrez ou ouvrez apparaîtront ici.</p>
      {/if}
    {/if}
  </main>
</div>

<style>
  .home {
    position: absolute;
    inset: 0;
    z-index: 20;
    display: flex;
    background: var(--bg-chrome);
    border-top: 1px solid var(--line);
  }
  small {
    color: var(--ink-muted);
    font: var(--ui-caption);
  }
  nav {
    display: flex;
    flex: none;
    flex-direction: column;
    gap: 1px;
    width: 248px;
    padding: 14px 10px 10px;
    overflow-y: auto;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 0 6px 14px;
  }
  .brand > span:last-child {
    display: flex;
    flex-direction: column;
  }
  .brand b {
    font: 600 14px/18px var(--sans);
  }
  .logo {
    display: flex;
    align-items: center;
    justify-content: center;
    width: 28px;
    height: 28px;
    border-radius: var(--radius-lg);
    background: var(--ink);
    color: var(--bg-chrome);
    font: 600 12px/1 var(--sans);
  }
  .new,
  .open {
    display: flex;
    flex: none;
    align-items: center;
    justify-content: center;
    gap: var(--space-3);
    margin: 0 2px 6px;
  }
  .new {
    height: 32px;
    background: var(--accent);
    color: var(--on-accent);
    font-weight: 600;
  }
  .new small {
    color: inherit;
    opacity: 0.85;
  }
  .new:focus-visible {
    outline-offset: 2px;
  }
  .open {
    height: 28px;
    border: 1px solid var(--line);
    background: var(--bg-raised);
    font: var(--ui-label);
  }
  .open:hover,
  .item:hover {
    background: var(--bg-hover);
  }
  nav h2 {
    margin: 0;
    padding: 14px 12px 4px;
    color: var(--ink-muted);
    font: 600 11px/14px var(--sans);
    letter-spacing: 0.04em;
    text-transform: uppercase;
  }
  .item {
    display: flex;
    flex: none;
    align-items: center;
    gap: 10px;
    height: 34px;
    padding: 0 12px;
    text-align: left;
  }
  .item small {
    margin-left: auto;
  }
  .item.back {
    margin-bottom: 6px;
  }
  .item[aria-current] {
    background: var(--accent-soft);
    color: var(--accent);
    font-weight: 600;
  }
  .engine {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
    margin: auto 2px var(--space-3);
    padding: 10px 12px;
    border: 1px solid var(--line);
    border-radius: var(--radius-lg);
    background: var(--bg-raised);
  }
  .engine b {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    font: 600 12px/16px var(--sans);
  }
  .engine b::before {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--warning);
    content: '';
  }
  .engine b.ready::before {
    background: var(--success);
  }
  main {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 28px;
    min-width: 0;
    padding: 28px 36px;
    overflow-y: auto;
  }
  main > :global(*) {
    flex: none;
  }
  header {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    margin-bottom: 10px;
  }
  h1 {
    margin: 0;
    font: 600 20px/28px var(--sans);
  }
  main h2 {
    margin: 0;
    font: var(--ui-title);
  }
  p {
    margin: -6px 0 18px;
    color: var(--ink-muted);
  }
  .empty {
    margin: 0;
  }
  .link {
    color: var(--accent);
    font: var(--ui-label);
  }
  .link:hover {
    text-decoration: underline;
  }
  .templates {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 20px;
  }
  .recent {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: var(--space-4);
  }
</style>
