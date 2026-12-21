import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { editor } from '../editor/editor.svelte'
import { parseDocument, serializeDocument } from '../editor/file'
import { emptyDocument } from '../editor/sample'
import { dialog } from './dialog.svelte'
import { suggestName } from './file-name'

const messageOf = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** Le fichier du document ouvert : nouveau, ouvrir, enregistrer, fermer. */
class DocumentSession {
  path = $state<string | null>(null)
  readonly name = $derived(this.path?.split(/[\\/]/).at(-1) ?? 'Sans titre')
  readonly title = $derived(`${this.name}${editor.modified ? ' (modifié)' : ''} — OTex Editor`)
  /** Une seule opération à la fois : une fenêtre de choix est peut-être déjà ouverte. */
  #busy = false

  async #exclusive(action: () => Promise<void>) {
    if (this.#busy) return
    this.#busy = true
    try {
      if (isTauri()) await action()
      else await dialog.notify('Fichiers', "Les fichiers ne sont accessibles que dans l'application.")
    } finally {
      this.#busy = false
      editor.focus()
    }
  }

  /** Renvoie `false` si rien n'a été enregistré. */
  async #save(path: string | null): Promise<boolean> {
    const doc = editor.document
    try {
      const saved = await invoke<string | null>('save_document', {
        path,
        suggestedName: this.path ? this.name : suggestName(editor.outline.find((item) => item.title)?.title),
        contents: serializeDocument(doc),
      })
      if (saved === null) return false
      this.path = saved
      // Le texte a pu changer pendant l'écriture : seul ce qui a été écrit est enregistré.
      editor.markSaved(doc)
      return true
    } catch (error) {
      await dialog.notify("Le document n'a pas été enregistré", messageOf(error))
      return false
    }
  }

  /** Propose d'enregistrer les modifications. Renvoie `false` s'il faut rester sur le document. */
  async #canLeave(): Promise<boolean> {
    if (!editor.modified) return true
    const answer = await dialog.ask({
      title: 'Enregistrer les modifications ?',
      message: `« ${this.name} » a été modifié. Sans enregistrement, ces modifications seront perdues.`,
      actions: [
        { id: 'cancel', label: 'Annuler' },
        { id: 'discard', label: 'Ne pas enregistrer' },
        { id: 'save', label: 'Enregistrer' },
      ],
      cancel: 'cancel',
    })
    return answer === 'save' ? this.#save(this.path) : answer === 'discard'
  }

  create = () =>
    this.#exclusive(async () => {
      if (!(await this.#canLeave())) return
      editor.load(emptyDocument)
      this.path = null
    })

  open = () =>
    this.#exclusive(async () => {
      if (!(await this.#canLeave())) return
      try {
        const file = await invoke<{ path: string; contents: string } | null>('open_document')
        if (!file) return
        editor.load(parseDocument(file.contents))
        this.path = file.path
      } catch (error) {
        await dialog.notify("Le document n'a pas été ouvert", messageOf(error))
      }
    })

  save = () => this.#exclusive(async () => void (await this.#save(this.path)))
  saveAs = () => this.#exclusive(async () => void (await this.#save(null)))

  close = () =>
    this.#exclusive(async () => {
      if (await this.#canLeave()) await getCurrentWindow().destroy()
    })

  /** Passe par `close` quelle que soit la façon de fermer la fenêtre. Renvoie l'arrêt de l'écoute. */
  watchWindow(): () => void {
    if (!isTauri()) return () => {}
    const listening = getCurrentWindow().onCloseRequested((event) => {
      event.preventDefault()
      void this.close()
    })
    return () => void listening.then((stop) => stop())
  }
}

export const session = new DocumentSession()
