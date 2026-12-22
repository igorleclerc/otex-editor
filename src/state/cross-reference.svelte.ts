import { tick } from 'svelte'
import { placeCrossReference } from '../editor/cross-reference'
import { editor } from '../editor/editor.svelte'
import type { CrossReferenceForm } from '../editor/targets'

/** La fenêtre « Renvoi ». */
class CrossReferenceState {
  isOpen = $state(false)

  /** Insère un renvoi, ou change la cible de celui qui est sélectionné. */
  open = () => {
    this.isOpen = true
  }

  place = (pos: number, form: CrossReferenceForm) => this.close(() => editor.run(placeCrossReference(pos, form)))

  /** Ferme la fenêtre, puis agit sur la page : elle ne peut pas reprendre le clavier avant. */
  close = (then: () => void = () => editor.focus()) => {
    this.isOpen = false
    void tick().then(then)
  }
}

export const crossReference = new CrossReferenceState()
