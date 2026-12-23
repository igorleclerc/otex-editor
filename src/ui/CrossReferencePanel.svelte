<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import { setCrossReferenceForm } from '../editor/cross-reference'
  import { editor } from '../editor/editor.svelte'
  import { describe, targetsById, type CrossReferenceForm } from '../editor/targets'
  import { crossReference } from '../state/cross-reference.svelte'
  import { FORM_LABELS } from './cross-reference-labels'
  import Select from './Select.svelte'

  const { reference }: { reference: { target: string; form: CrossReferenceForm } } = $props()

  const target = $derived(targetsById(editor.document).get(reference.target))
  const forms = $derived(
    (Object.keys(FORM_LABELS) as CrossReferenceForm[]).filter((form) => form === reference.form || describe(target, form)),
  )
</script>

<h2>{t('Renvoi')}</h2>
{#if target}
  <div class="field">
    {t('Texte')}
    <Select
      label="Texte"
      large
      options={forms.map((form) => FORM_LABELS[form])}
      bind:value={
        () => FORM_LABELS[reference.form],
        (label) => editor.run(setCrossReferenceForm(forms.find((form) => FORM_LABELS[form] === label)!))
      }
    />
  </div>
  <button type="button" class="action" onclick={() => editor.goTo(target.pos)}>{t('Voir la cible')}</button>
{/if}
<button type="button" class="action" onclick={crossReference.open}>{t(target ? 'Changer la cible…' : 'Choisir une cible…')}</button>
{#if target}
  <p>{t("Le numéro suit sa cible, même si l'ordre du document change. Un double clic sur le renvoi mène aussi à sa cible.")}</p>
{:else}
  <p>{t("L'élément auquel ce renvoi menait n'est plus dans le document.")}</p>
{/if}
