interface Question<Id extends string = string> {
  title: string
  message: string
  /** Un tableau sous le message : un nom et sa valeur par ligne. */
  rows?: [string, string][]
  /** Les valeurs du tableau sont des raccourcis clavier. */
  areShortcuts?: boolean
  /** De gauche à droite. La dernière est l'action principale. */
  actions: { id: Id; label: string }[]
  /** Réponse donnée par Échap et par le bouton Fermer. */
  cancel: Id
}

class DialogState {
  current = $state.raw<(Question & { answer: (id: string) => void }) | null>(null)

  /** Affiche une fenêtre modale et attend la réponse. */
  ask<Id extends string>(question: Question<Id>): Promise<Id> {
    return new Promise((resolve) => {
      this.current = {
        ...question,
        answer: (id) => {
          this.current = null
          resolve(id as Id)
        },
      }
    })
  }

  async notify(title: string, message: string, rows?: [string, string][], areShortcuts = false) {
    await this.ask({ title, message, rows, areShortcuts, actions: [{ id: 'close', label: 'Fermer' }], cancel: 'close' })
  }
}

export const dialog = new DialogState()
