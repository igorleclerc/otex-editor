<script lang="ts">
  import { editor } from '../editor/editor.svelte'
  import { setEquation } from '../editor/equation'
  import type { EquationAlign } from '../editor/schema'
  import Select from './Select.svelte'

  const { equation }: { equation: NonNullable<typeof editor.equation> } = $props()

  const aligns: Record<EquationAlign, string> = { center: 'Centré', left: 'À gauche' }
</script>

<h2>Équation</h2>
<button type="button" class="action" onclick={editor.editEquation}>Modifier l'équation…</button>
{#if equation.display}
  <div class="field">
    Alignement
    <Select
      label="Alignement"
      large
      options={Object.values(aligns)}
      bind:value={
        () => aligns[equation.align],
        (label) => editor.run(setEquation({ align: label === aligns.left ? 'left' : 'center' }))
      }
    />
  </div>
  <label class="check">
    <input
      type="checkbox"
      bind:checked={() => equation.numbered, (numbered) => editor.run(setEquation({ numbered }))}
    />
    Numéroter cette équation
  </label>
{/if}
<p>Un double clic sur l'équation l'ouvre aussi dans son éditeur.</p>
