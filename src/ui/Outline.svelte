<script lang="ts">
  import Icon from './icons/Icon.svelte'
  import { t } from '../i18n/index.svelte'
  import { appendSection } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import { ui } from '../state/ui.svelte'
  import IconButton from './IconButton.svelte'
</script>

<aside aria-label={t('Plan du document')}>
  <div class="head">
    {t('Plan du document')}
    <IconButton label="Replier le plan" onclick={() => (ui.outlineOpen = false)}>
      <Icon name="chevrons-left" size={14} />
    </IconButton>
  </div>
  <nav aria-label={t('Sections')}>
    {#if editor.titlePage}<button type="button" onclick={editor.showTop}>{t('Page de garde')}</button>{/if}
    {#each editor.outline as item (item.pos)}
      <button
        type="button"
        class="level{item.level}"
        aria-current={item.pos === editor.currentSection ? 'true' : undefined}
        onclick={() => editor.goTo(item.pos)}
      >
        {item.number}
        {item.title || t('Titre vide')}
      </button>
    {:else}
      <p>{t('Appliquez le style Titre 1 à une ligne pour la voir ici.')}</p>
    {/each}
  </nav>
  <div class="foot">
    <button type="button" class="add" onclick={() => editor.run(appendSection)}><Icon name="plus" size={14} />{t('Ajouter une section')}</button>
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
    overflow: hidden;
    text-align: left;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  nav button.level2 {
    padding-left: var(--space-6);
  }
  nav button.level3 {
    padding-left: 40px;
  }
  nav p {
    margin: 0;
    padding: var(--space-2) var(--space-3);
    color: var(--ink-muted);
    font: var(--ui-label);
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
