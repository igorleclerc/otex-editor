<script lang="ts">
  import { setDocumentAttr } from '../editor/commands'
  import { editor } from '../editor/editor.svelte'
  import { CITATION_STYLES, type CitationStyle } from '../editor/sources'
  import Select from './Select.svelte'

  const { width, large }: { width?: string; large?: boolean } = $props()

  const styles = Object.keys(CITATION_STYLES) as CitationStyle[]
</script>

<Select
  label="Style de citation"
  {width}
  {large}
  options={Object.values(CITATION_STYLES)}
  bind:value={
    () => CITATION_STYLES[editor.settings.citationStyle],
    (label) => editor.run(setDocumentAttr('citationStyle', styles.find((style) => CITATION_STYLES[style] === label)!))
  }
/>
