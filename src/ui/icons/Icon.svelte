<script lang="ts">
  import { drawings } from 'virtual:icons'
  import { settings } from '../../state/settings.svelte'
  import type { IconName, IconSet } from './names'

  interface Props {
    name: IconName
    size?: number
    /** Épaisseur du trait, pour les séries dessinées au trait. */
    strokeWidth?: number
    /** Par défaut, celle des réglages. */
    set?: IconSet
  }
  const { name, size = 16, strokeWidth = 1.5, set = settings.icons }: Props = $props()
  const [viewBox, body] = $derived(drawings[set][name] ?? drawings.lucide[name]!)
</script>

<!-- Le dessin vient de l'application elle-même, jamais d'un document. -->
<svg width={size} height={size} {viewBox} stroke-width={strokeWidth} aria-hidden="true">
  {@html body}
</svg>
