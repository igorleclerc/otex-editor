<script lang="ts">
  import { setDocumentAttr } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import { CITATION_STYLES, OFFERED_STYLES, type CitationStyle } from '../editor/sources'
  import Select from './Select.svelte'

  const { width, large }: { width?: string; large?: boolean } = $props()

  const styles = $derived<CitationStyle[]>([...new Set([...OFFERED_STYLES, editor.settings.citationStyle])])
</script>

<Select
  label="Style de citation"
  {width}
  {large}
  options={styles.map((style) => CITATION_STYLES[style])}
  bind:value={
    () => CITATION_STYLES[editor.settings.citationStyle],
    (label) => editor.run(setDocumentAttr('citationStyle', styles.find((style) => CITATION_STYLES[style] === label)!))
  }
/>
