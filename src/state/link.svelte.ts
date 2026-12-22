import { tick } from 'svelte'

interface LinkAnswer {
  href: string
  /** `null` quand le lien se pose sur la sélection telle quelle. */
  text: string | null
}

interface Request {
  href: string
  text: string | null
  answer: (link: LinkAnswer | null) => void
}

/** La fenêtre « Lien ». */
class LinkDialogState {
  current = $state.raw<Request | null>(null)

  /** Demande une adresse. Renvoie `null` si l'utilisateur annule. */
  edit(draft: { href: string; text: string | null }): Promise<LinkAnswer | null> {
    return new Promise((resolve) => {
      this.current = {
        ...draft,
        answer: (link) => {
          this.current = null
          // Tant que la fenêtre est là, la page ne peut pas reprendre le clavier.
          void tick().then(() => resolve(link))
        },
      }
    })
  }
}

export const linkDialog = new LinkDialogState()
