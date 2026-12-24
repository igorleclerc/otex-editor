import { settings } from '../../state/settings.svelte'
import { fold } from '../find-commands'
import type { IconName } from '../icons/names'

/** Les rubriques, dans l'ordre du menu. Pour en ajouter une : une ligne ici, et sa `Section` dans `SettingsDialog`. */
export const SECTIONS = [
  { id: 'general', label: 'Général', icon: 'settings' },
  { id: 'appearance', label: 'Apparence', icon: 'palette' },
  { id: 'icons', label: 'Icônes', icon: 'layout-grid' },
  { id: 'spelling', label: 'Orthographe', icon: 'spell-check' },
  { id: 'about', label: 'À propos', icon: 'info' },
] as const satisfies { id: string; label: string; icon: IconName }[]

export type SectionId = (typeof SECTIONS)[number]['id']

/** Ce que montre la fenêtre des réglages : une rubrique, ou les réglages trouvés dans toutes. */
class SettingsView {
  section = $state<SectionId>('general')
  query = $state('')
  readonly isSearching = $derived(this.query.trim() !== '')

  open(section: SectionId) {
    this.section = section
    this.query = ''
  }

  /** Chaque mot cherché se trouve dans l'un des textes. */
  matches(...texts: string[]): boolean {
    const all = fold(texts.join(' '))
    return fold(this.query).split(/\s+/).every((word) => all.includes(word))
  }
}

export const view = new SettingsView()

export function openSettings(section: SectionId) {
  view.open(section)
  settings.open()
}
