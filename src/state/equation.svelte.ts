import { tick } from 'svelte'
import type { EquationDraft } from '../editor/equation'

interface Request {
  /** L'équation à modifier, ou une équation vide à insérer. */
  draft: EquationDraft
  isNew: boolean
  /** Le numéro qu'elle porterait, comme « 1.2 ». */
  number: string
  answer: (draft: EquationDraft | null) => void
}

class EquationEditorState {
  current = $state.raw<Request | null>(null)

  /** Ouvre l'éditeur d'équation. Renvoie `null` si l'utilisateur annule. */
  edit(request: Omit<Request, 'answer'>): Promise<EquationDraft | null> {
    return new Promise((resolve) => {
      this.current = {
        ...request,
        answer: (draft) => {
          this.current = null
          // Tant que la fenêtre est là, la page ne peut pas reprendre le clavier.
          void tick().then(() => resolve(draft))
        },
      }
    })
  }
}

export const equationEditor = new EquationEditorState()
