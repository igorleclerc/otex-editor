<script lang="ts">
  import Select from './Select.svelte'
  import Tabs from './Tabs.svelte'

  let active = $state<'properties' | 'preview'>('properties')
</script>

<aside aria-label="Panneau de droite">
  <div class="tabs">
    <Tabs
      label="Panneau de droite"
      prefix="side"
      height="32px"
      padding="var(--space-3)"
      tabs={[
        { id: 'properties', label: 'Propriétés' },
        { id: 'preview', label: 'Aperçu PDF' },
      ]}
      bind:active
    />
  </div>
  <div class="panel" role="tabpanel" id="side-panel" aria-labelledby="side-tab-{active}">
    {#if active === 'properties'}
      <h2>Équation</h2>
      <div class="field">
        Numérotation
        <Select label="Numérotation" large options={['Par chapitre (1.1)', 'Continue (1)', 'Aucune']} />
      </div>
      <div class="field">
        Alignement
        <Select label="Alignement" large options={['Centré', 'À gauche']} />
      </div>
      <label class="check"><input type="checkbox" checked /> Ajouter à la liste des équations</label>
      <label class="field">
        Étiquette de renvoi
        <input class="text" value="eq:energie" spellcheck="false" />
      </label>
      <p>L'étiquette sert à citer l'équation ailleurs : « voir l'équation (1.1) ».</p>
    {:else}
      <p class="empty">L'aperçu PDF s'affichera ici après la première compilation.</p>
    {/if}
  </div>
</aside>

<style>
  aside {
    display: flex;
    flex: none;
    flex-direction: column;
    width: 300px;
    border-left: 1px solid var(--line);
    background: var(--bg-panel);
  }
  .tabs {
    border-bottom: 1px solid var(--line);
  }
  .panel {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: var(--space-4);
    min-height: 0;
    padding: var(--space-4);
    overflow-y: auto;
    font: var(--ui-label);
  }
  h2 {
    margin: 0;
    font: var(--ui-heading);
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: var(--space-2);
  }
  .check {
    display: flex;
    align-items: center;
    gap: var(--space-3);
  }
  .check input {
    accent-color: var(--accent);
  }
  .text {
    height: var(--size-control-lg);
    padding: 0 var(--space-3);
    border: 1px solid var(--line-strong);
    border-radius: var(--radius-md);
    background: var(--bg-raised);
    font: var(--code);
  }
  p {
    margin: 0;
    padding-top: var(--space-4);
    border-top: 1px solid var(--line);
    color: var(--ink-muted);
  }
  p.empty {
    padding: 0;
    border: 0;
  }
</style>
