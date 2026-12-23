import { invoke, isTauri } from '@tauri-apps/api/core'
import { getCurrentWindow } from '@tauri-apps/api/window'
import { tick } from 'svelte'
import type { Node } from 'prosemirror-model'
import { editor } from '../editor/editor.svelte'
import { parseDocument } from '../editor/file'
import { newTexFile, writeTex, type TexFile } from '../editor/to-tex'
import { createDocument, type TemplateId } from '../editor/templates'
import type { DrawingResult } from '../editor/latex-preview'
import { dialog } from './dialog.svelte'
import { knownDrawings } from './known-drawings'
import { measureLayout, withKnownLayout } from './page-layout'
import { messageOf } from './error'
import { bibliographyName, suggestName } from './file-name'
import { recent } from './recent.svelte'
import { openTex } from './tex'
import { isTrusted, trust } from './trust'
import { ui, type HomeView } from './ui.svelte'

/** Laisse à l'écran le temps de montrer ce qui vient de changer. Une fenêtre cachée ne se dessine pas. */
const painted = () =>
  new Promise<void>((resolve) => {
    if (document.hidden) resolve()
    else requestAnimationFrame(() => setTimeout(resolve))
  })

interface OpenedFile {
  path: string
  contents: string
}

/** Le fichier du document ouvert : nouveau, ouvrir, enregistrer, fermer. */
class DocumentSession {
  path = $state<string | null>(null)
  /** Le fichier d'origine du document, ou un fichier neuf. `null` avant le premier document. */
  tex = $state.raw<TexFile | null>(null)
  /** L'ancien fichier `.otex` d'où vient le document, tant qu'il n'est pas enregistré en `.tex`. */
  #converted = $state<string | null>(null)
  /** Le fichier dont il faut connaître l'auteur avant d'exécuter ses commandes. */
  readonly origin = $derived(this.path ?? this.#converted)
  /** Le nom du fichier en cours d'ouverture, que l'écran d'attente affiche. */
  opening = $state<string | null>(null)
  /** Un document a été créé ou ouvert : l'écran d'accueil peut y revenir. */
  isActive = $state(false)
  readonly name = $derived(this.origin?.split(/[\\/]/).at(-1)!.replace(/\.otex$/i, '.tex') ?? 'Sans titre')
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
      const tex = this.tex ?? newTexFile(doc)
      // Le nom des sources dépend de celui du fichier : il faut d'abord le choisir.
      const target =
        path ?? (await invoke<string | null>('choose_document_path', { suggestedName: this.origin ? this.name : suggestName(editor.title) }))
      if (target === null) return false
      const bibliography = bibliographyName(target)
      const { source, images, needsFolder } = writeTex(doc, tex, bibliography)
      const isTrustedHere = await isTrusted(this.origin, tex, doc, false)
      await invoke('save_document', {
        path: target,
        contents: source,
        images,
        bibliography: tex.native && doc.attrs.sources.length ? { name: bibliography, sources: doc.attrs.sources } : null,
        folderOf: needsFolder ? this.path : null,
      })
      // Ce que l'auteur vient d'écrire lui-même ne doit pas lui être demandé à la prochaine ouverture.
      if (isTrustedHere && target !== this.path) trust(target)
      this.path = target
      this.#converted = null
      // Le texte a pu changer pendant l'écriture : seul ce qui a été écrit est enregistré.
      editor.markSaved(doc)
      void recent.note(target, doc.attrs.template)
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

  #show(doc: Node, path: string | null, tex: TexFile = newTexFile(doc), drawings?: ReadonlyMap<string, DrawingResult>) {
    editor.load(doc, !tex.native, tex.latex, drawings)
    this.tex = tex
    this.path = path
    this.#converted = null
    this.isActive = true
    ui.closePreview()
    ui.homeOpen = false
  }

  /** Montre l'écran d'attente jusqu'à ce que la page soit dessinée. Il reçoit aussi les clics impatients. */
  async #whileOpening(path: string, action: () => Promise<void>) {
    this.opening = path.split(/[\\/]/).at(-1)!
    await tick()
    await painted()
    try {
      await action()
      await tick()
      // La mise en page se calcule à la première image et se voit à la suivante.
      await painted()
      await painted()
    } finally {
      this.opening = null
    }
  }

  async #showFile({ path, contents }: OpenedFile) {
    if (/\.tex$/i.test(path)) {
      const { doc: read, tex } = await openTex(path, contents)
      const doc = await withKnownLayout(read, tex)
      this.#show(doc, path, tex, await knownDrawings(doc, tex))
      void measureLayout(tex, path, this.origin)
    } else {
      // L'ancien format se lit encore, mais s'enregistre en `.tex`. Le fichier d'origine reste en place.
      this.#show(parseDocument(contents), null)
      this.#converted = path
    }
    const doc = editor.document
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
        if (file) await this.#whileOpening(file.path, () => this.#showFile(file))
      } catch (error) {
        await dialog.notify("Le document n'a pas été ouvert", messageOf(error))
      }
    })

  /** Ouvre un document de la liste des récents. */
  openRecent = (path: string) =>
    this.#exclusive(async () => {
      if (!(await this.#canLeave())) return
      try {
        await this.#whileOpening(path, async () => this.#showFile(await invoke<OpenedFile>('open_recent', { path })))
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
      if (file) await this.#whileOpening(file.path, () => this.#showFile(file))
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
