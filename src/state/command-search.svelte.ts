/** Le champ « Rechercher une commande » de la barre de titre. */
class CommandSearch {
  field: HTMLInputElement | null = null

  open = () => {
    this.field?.focus()
    this.field?.select()
  }
}

export const commandSearch = new CommandSearch()
