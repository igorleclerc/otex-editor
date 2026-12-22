import { tick } from 'svelte'
import { cleanBands, type Bands } from '../editor/bands'
import { setDocumentAttr } from '../editor/commands'
import { editor } from '../editor/editor.svelte'

/** La fenêtre « En-tête et pied de page ». Rien ne change dans le document avant sa validation. */
class BandsDialogState {
  draft = $state<Bands | null>(null)

  open = () => {
    this.draft = structuredClone(editor.settings.bands)
  }

  close = () => this.#leave(() => editor.focus())

  save = () => {
    const bands = cleanBands($state.snapshot(this.draft) as Bands)
    this.#leave(() => editor.run(setDocumentAttr('bands', bands)))
  }

  #leave(then: () => void) {
    this.draft = null
    // La page ne peut pas reprendre le clavier tant que la fenêtre est là.
    void tick().then(then)
  }
}

export const bandsDialog = new BandsDialogState()
