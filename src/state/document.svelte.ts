import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { tick } from 'svelte'
import type { Node } from 'prosemirror-model'
import { editor } from '../editor/editor.svelte'
import { parseDocument, serializeDocument } from '../editor/file'
import { writeTex, type TexFile } from '../editor/to-tex'
import { createDocument, type TemplateId } from '../editor/templates'
import { dialog } from './dialog.svelte'
import { messageOf } from './error'
import { suggestName } from './file-name'
import { recent } from './recent.svelte'
import { openTex } from './tex'
import { ui, type HomeView } from './ui.svelte'

interface OpenedFile {
  path: string
  contents: string
}

/** Le fichier du document ouvert : nouveau, ouvrir, enregistrer, fermer. */
class DocumentSession {
  path = $state<string | null>(null)
  /** Le fichier d'origine, si le document est un `.tex`. */
  tex = $state.raw<TexFile | null>(null)
  /** Un document a été créé ou ouvert : l'écran d'accueil peut y revenir. */
  isActive = $state(false)
  readonly name = $derived(this.path?.split(/[\\/]/).at(-1) ?? 'Sans titre')
  readonly title = $derived(ui.homeOpen ? 'OTex Editor' : `${this.name}${editor.modified ? ' (modifié)' : ''} — OTex Editor`)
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
      // La page ne peut pas reprendre le clavier derrière l'écran d'accueil.
      await tick()
      if (!ui.homeOpen) editor.focus()
    }
  }

  /** Renvoie `false` si rien n'a été enregistré. */
  async #save(path: string | null): Promise<boolean> {
    const doc = editor.document
    try {
      const { source, images } = this.tex ? writeTex(doc, this.tex) : { source: serializeDocument(doc), images: [] }
      const saved = await invoke<string | null>('save_document', {
        path,
        suggestedName: this.path ? this.name : suggestName(editor.title),
        contents: source,
        images,
        texFolderOf: this.tex && this.path,
      })
      if (saved === null) return false
      this.path = saved
      // Le texte a pu changer pendant l'écriture : seul ce qui a été écrit est enregistré.
      editor.markSaved(doc)
      void recent.note(saved, doc.attrs.template)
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

  #show(doc: Node, path: string | null, tex: TexFile | null = null) {
    editor.load(doc, !!tex)
    this.tex = tex
    this.path = path
    this.isActive = true
    ui.closePreview()
    ui.homeOpen = false
  }

  async #showFile({ path, contents }: OpenedFile) {
    const { doc, tex } = /\.tex$/i.test(path) ? await openTex(path, contents) : { doc: parseDocument(contents), tex: null }
    this.#show(doc, path, tex)
    void recent.note(path, doc.attrs.template)
  }

  /** Commence un document d'après un modèle, vierge par défaut. */
  createFrom = (template: TemplateId) =>
    this.#exclusive(async () => {
      if (await this.#canLeave()) this.#show(createDocument(template), null)
    })
  create = () => this.createFrom('blank')

  open = () =>
    this.#exclusive(async () => {
      if (!(await this.#canLeave())) return
      try {
        const file = await invoke<OpenedFile | null>('open_document')
        if (file) await this.#showFile(file)
      } catch (error) {
        await dialog.notify("Le document n'a pas été ouvert", messageOf(error))
      }
    })

  /** Ouvre un document de la liste des récents. */
  openRecent = (path: string) =>
    this.#exclusive(async () => {
      if (!(await this.#canLeave())) return
      try {
        await this.#showFile(await invoke<OpenedFile>('open_recent', { path }))
      } catch (error) {
        const answer = await dialog.ask({
          title: "Le document n'a pas été ouvert",
          message: messageOf(error),
          actions: [
            { id: 'forget', label: 'Retirer de la liste' },
            { id: 'close', label: 'Fermer' },
          ],
          cancel: 'close',
        })
        if (answer === 'forget') await recent.forget(path)
      }
    })

  /** Ouvre le document sur lequel l'utilisateur a double-cliqué, s'il y en a un. */
  openStartupDocument = async () => {
    if (!isTauri()) return
    try {
      const file = await invoke<OpenedFile | null>('open_requested_document')
      if (file) await this.#showFile(file)
    } catch (error) {
      await dialog.notify("Le document n'a pas été ouvert", messageOf(error))
    }
  }

  /** Sur Mac, un double clic dans le Finder ouvre le document dans l'application déjà lancée. */
  openRequestedDocument = () =>
    this.#exclusive(async () => {
      if (await this.#canLeave()) await this.openStartupDocument()
    })

  showHome = (view: HomeView = 'home') => {
    void recent.load()
    ui.homeView = view
    ui.homeOpen = true
  }

  leaveHome = async () => {
    ui.homeOpen = false
    await tick()
    editor.focus()
  }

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
