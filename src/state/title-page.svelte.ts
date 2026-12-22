import { tick } from 'svelte'
import { setDocumentAttr } from '../editor/commands'
import { editor } from '../editor/editor.svelte'
import { cleanTitlePage, newTitlePage, type TitlePage } from '../editor/title-page'

/** L'assistant de page de garde. Rien ne change dans le document avant la dernière étape. */
class TitlePageWizard {
  draft = $state<TitlePage | null>(null)
  /** Rang de l'étape affichée. */
  step = $state(0)
  isNew = $state(true)

  open = () => {
    const current = editor.titlePage
    this.isNew = !current
    // Une page déjà remplie s'ouvre sur ses informations.
    this.step = current ? 1 : 0
    const fresh = newTitlePage()
    this.draft = current ? { ...current, fields: { ...fresh.fields, ...current.fields }, logos: [...current.logos] } : fresh
  }

  close = () => this.#leave(() => editor.focus())

  save = () => {
    const page = cleanTitlePage($state.snapshot(this.draft) as TitlePage)
    this.#leave(() => {
      editor.run(setDocumentAttr('titlePage', page))
      editor.showTop()
    })
  }

  remove = () => this.#leave(() => editor.run(setDocumentAttr('titlePage', null)))

  #leave(then: () => void) {
    this.draft = null
    // La page ne peut pas reprendre le clavier tant que la fenêtre est là.
    void tick().then(then)
  }
}

export const titlePageWizard = new TitlePageWizard()
