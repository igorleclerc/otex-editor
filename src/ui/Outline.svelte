<script lang="ts">
  import ChevronsLeft from '@lucide/svelte/icons/chevrons-left'
  import Plus from '@lucide/svelte/icons/plus'
  import { ui } from '../state/ui.svelte'
  import IconButton from './IconButton.svelte'

  // Contenu d'exemple, en attendant le vrai modèle de document.
  const sections = [
    { title: 'Page de garde', level: 1 },
    { title: 'Résumé', level: 1 },
    { title: 'Table des matières', level: 1 },
    { title: '1 Introduction', level: 1 },
    { title: '1.1 Contexte', level: 2 },
    { title: '1.2 Problématique', level: 2 },
    { title: "2 État de l'art", level: 1 },
    { title: '3 Méthodologie', level: 1 },
    { title: '4 Résultats', level: 1 },
    { title: 'Conclusion', level: 1 },
    { title: 'Bibliographie', level: 1 },
    { title: 'Annexes', level: 1 },
  ]
  let current = $state('1 Introduction')
</script>

<aside aria-label="Plan du document">
  <div class="head">
    Plan du document
    <IconButton label="Replier le plan" onclick={() => (ui.outlineOpen = false)}>
      <ChevronsLeft size={14} strokeWidth={1.5} />
    </IconButton>
  </div>
  <nav aria-label="Sections">
    {#each sections as section (section.title)}
      <button
        type="button"
        class={{ sub: section.level === 2 }}
        aria-current={section.title === current ? 'true' : undefined}
        onclick={() => (current = section.title)}
      >
        {section.title}
      </button>
    {/each}
  </nav>
  <div class="foot">
    <button type="button" class="add"><Plus size={14} strokeWidth={1.5} />Ajouter une section</button>
  </div>
</aside>

<style>
  aside {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 240px;
    border-right: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 10px var(--space-4) 6px;
    font: var(--ui-heading);
  }
  nav {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 1px;
    min-height: 0;
    padding: 0 var(--space-3);
    overflow-y: auto;
  }
  nav button {
    flex: none;
    padding: var(--space-2) var(--space-3);
    text-align: left;
  }
  nav button.sub {
    padding-left: var(--space-6);
  }
  nav button:hover,
  .add:hover {
    background: var(--bg-hover);
  }
  nav button[aria-current] {
    background: var(--accent-soft);
    font-weight: 600;
  }
  .foot {
    padding: var(--space-3) var(--space-4);
    border-top: 1px solid var(--line);
  }
  .add {
    display: flex;
    align-items: center;
    gap: var(--space-2);
    height: var(--size-control);
    padding: 0 6px;
    color: var(--accent);
    font: var(--ui-label);
  }
</style>
