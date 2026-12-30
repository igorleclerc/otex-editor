<script lang="ts">
  import { schema } from '../../editor/schema'
  import { t } from '../../i18n/index.svelte'
  import { session } from '../../state/document.svelte'
  import { templates, type OwnTemplate } from '../../state/templates.svelte'
  import Icon from '../icons/Icon.svelte'
  import MenuPopup from '../MenuPopup.svelte'
  import type { MenuEntry } from '../menus'
  import SheetPreview from '../SheetPreview.svelte'
  import { dayName } from './dates'
  import RenameDialog from './RenameDialog.svelte'

  let opened = $state<string | null>(null)
  let renamed = $state.raw<OwnTemplate | null>(null)

  /** Une vignette d'une autre version de l'application peut ne plus se lire. */
  function previewOf({ preview }: OwnTemplate) {
    try {
      const doc = schema.nodeFromJSON(preview)
      doc.check()
      return doc
    } catch {
      return null
    }
  }

  const actionsOf = (template: OwnTemplate): MenuEntry[] => [
    { label: 'Nouveau document', action: () => session.createFromOwn(template) },
    { label: 'Modifier le modèle', action: () => session.editTemplate(template) },
    { label: 'Renommer…', action: () => (renamed = template) },
    'separator',
    { label: 'Supprimer…', action: () => session.deleteTemplate(template) },
  ]
</script>

<svelte:window
  onpointerdown={(event) => {
    if (opened && !(event.target as Element).closest('[data-template-menu]')) opened = null
  }}
  onblur={() => (opened = null)}
/>

{#if templates.list.length}
  <section>
    <h2>{t('Mes modèles')}</h2>
    <div class="templates">
      {#each templates.list as template (template.id)}
        {const preview = $derived(previewOf(template))}
        <div class="template">
          <button type="button" class="card" aria-label={template.name} onclick={() => session.createFromOwn(template)}>
            {#if preview}<SheetPreview doc={preview} height={200} maxWidth={160} isTitlePage={!!preview.attrs.titlePage} />{/if}
          </button>
          <div class="about">
            <div class="text">
              <span class="label" title={template.name}>{template.name}</span>
              <span class="created">{t('Créé {day}', { day: dayName(template.created) })}</span>
            </div>
            <div class="menu" data-template-menu={opened === template.id ? '' : undefined}>
              <button
                type="button"
                class="more"
                aria-label={t('Actions du modèle « {name} »', { name: template.name })}
                aria-haspopup="menu"
                aria-expanded={opened === template.id}
                onclick={() => (opened = opened === template.id ? null : template.id)}
              >
                <Icon name="ellipsis" />
              </button>
              {#if opened === template.id}
                <div class="popup">
                  <MenuPopup
                    label="Actions"
                    items={actionsOf(template)}
                    onchoose={({ action }) => {
                      opened = null
                      action()
                    }}
                    onclose={() => (opened = null)}
                  />
                </div>
              {/if}
            </div>
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

{#if renamed}<RenameDialog template={renamed} onclose={() => (renamed = null)} />{/if}

<style>
  h2 {
    margin: 0 0 10px;
    font: var(--ui-title);
  }
  .templates {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 20px;
  }
  .template {
    display: flex;
    flex-direction: column;
    gap: var(--space-3);
    min-width: 0;
  }
  .card {
    display: flex;
    align-items: center;
    justify-content: center;
    height: 226px;
    border: 1px solid transparent;
    border-radius: var(--radius-lg);
    background: var(--bg-hover);
  }
  .card:hover {
    border-color: var(--line-strong);
  }
  .about {
    display: flex;
    align-items: flex-start;
    gap: var(--space-2);
  }
  .text {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }
  .label {
    overflow: hidden;
    font: var(--ui-heading);
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .created {
    color: var(--ink-muted);
    font: var(--ui-label);
  }
  .menu {
    position: relative;
    flex: none;
  }
  .more {
    display: flex;
    align-items: center;
    justify-content: center;
    width: var(--size-control);
    height: var(--size-control);
  }
  .more:hover,
  .more[aria-expanded='true'] {
    background: var(--bg-hover);
  }
  .popup {
    --menu-width: 190px;
    position: absolute;
    top: 100%;
    right: 0;
    z-index: 2;
  }
</style>
