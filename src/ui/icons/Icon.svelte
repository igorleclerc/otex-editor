<script lang="ts">
  import { settings } from '../../state/settings.svelte'
  import { drawingOf, type IconName, type IconSet } from './sets'

  interface Props {
    name: IconName
    size?: number
    /** Épaisseur du trait, pour les bibliothèques dessinées au trait. */
    strokeWidth?: number
    /** Par défaut, celle des réglages. */
    set?: IconSet
  }
  const { name, size = 16, strokeWidth = 1.5, set = settings.icons }: Props = $props()
  const isFilled = $derived(set.startsWith('phosphor'))
</script>

<!-- Le dessin vient de l'application elle-même, jamais d'un document. -->
<svg
  width={size}
  height={size}
  viewBox={isFilled ? '0 0 256 256' : '0 0 24 24'}
  fill={isFilled ? 'currentColor' : 'none'}
  stroke={isFilled ? 'none' : 'currentColor'}
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
>
  {@html drawingOf(name, set)}
</svg>
