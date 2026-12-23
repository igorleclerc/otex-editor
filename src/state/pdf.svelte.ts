import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { editor } from '../editor/editor.svelte'
import { toLatex } from '../editor/latex'
import { bibliographyFiles, forTectonic } from '../editor/tectonic'
import { flattenParts } from '../editor/parts'
import { writeTex } from '../editor/to-tex'
import { formatReferences } from '../editor/references'
import { dialog } from './dialog.svelte'
import { session } from './document.svelte'
import { messageOf } from './error'
import { suggestName } from './file-name'
import { hasLatex, isTrusted } from './trust'

export type PdfStatus = 'none' | 'compiling' | 'ready' | 'stale' | 'error'

/** Le PDF du document : compilation, aperçu, export. */
class PdfState {
  /** Le dernier PDF réussi. Il reste affiché pendant la compilation suivante. */
  data = $state.raw<Uint8Array<ArrayBuffer> | null>(null)
  /** Caractères absents de la police, donc absents du PDF. */
  missing = $state.raw<string[]>([])
  error = $state<string | null>(null)
  compiling = $state(false)
  /** Fichiers LaTeX téléchargés pendant la compilation en cours. */
  downloads = $state(0)
  #exported = $state<string | null>(null)

  /** Le document de la dernière tentative, réussie ou non. */
  #attempted = $state.raw<Node | null>(null)
  #current: Promise<void> | null = null
  #exporting = false

  readonly upToDate = $derived(this.#attempted === editor.document)
  /** Nom du fichier exporté, tant que le document n'a pas changé depuis. */
  readonly exported = $derived(this.upToDate ? this.#exported : null)
  readonly status = $derived.by((): PdfStatus => {
    if (this.compiling) return 'compiling'
    if (this.error) return 'error'
    if (!this.data) return 'none'
    return this.upToDate ? 'ready' : 'stale'
  })

  /** Compile le document s'il a changé. Attend d'abord la compilation en cours. */
  update = async () => {
    while (this.#current) await this.#current
    if (!this.upToDate) await this.#start()
  }

  /** Compile même si le document n'a pas changé : utile après une panne de réseau. */
  retry = async () => {
    while (this.#current) await this.#current
    await this.#start()
  }

  cancel = () => void invoke('cancel_pdf')

  export = async () => {
    if (this.#exporting) return
    this.#exporting = true
    await this.update()
    // Le document a déjà échoué tel quel : la cause a pu disparaître depuis.
    if (this.error) await this.retry()
    try {
      if (this.error) throw this.error
      this.#exported = await invoke<string | null>('export_pdf', {
        suggestedName: session.path
          ? session.name.replace(/\.tex$/i, '.pdf')
          : suggestName(editor.title, 'pdf'),
      })
    } catch (error) {
      await dialog.notify("Le PDF n'a pas été exporté", messageOf(error))
    } finally {
      this.#exporting = false
      editor.focus()
    }
  }

  #start() {
    this.#current = this.#compile(editor.document).finally(() => (this.#current = null))
    return this.#current
  }

  async #compile(doc: Node) {
    this.#attempted = doc
    this.compiling = true
    this.downloads = 0
    this.error = null
    this.#exported = null
    try {
      if (!isTauri()) throw "Le PDF n'est disponible que dans l'application."
      // Un `.tex` venu d'ailleurs est compilé tel qu'il serait enregistré. Celui d'OTex suit la page affichée.
      const { tex, path } = session
      if (!(await isTrusted(path, tex, doc))) throw "Le PDF n'a pas été créé, car vous n'avez pas fait confiance à l'auteur du document."
      const isForeign = !!tex && !tex.native
      const { source, images } = isForeign ? writeTex(doc, tex) : toLatex(doc, await formatReferences(doc), tex?.native?.extra)
      const { missing } = await invoke<{ missing: string[] }>('compile_pdf', {
        latex: isForeign ? forTectonic(flattenParts(source, tex.parts)) : source,
        bibliographies: isForeign ? bibliographyFiles(source) : [],
        images: images.map((image) => ('path' in image ? { name: image.path, data: image.data } : image)),
        // Le dossier du document ne sert qu'aux commandes écrites à la main.
        texFile: isForeign || tex?.native?.extra || hasLatex(doc) ? path : null,
        onDownload: new Channel<number>((count) => (this.downloads = count)),
      })
      this.data = new Uint8Array(await invoke<ArrayBuffer>('read_pdf'))
      this.missing = missing
    } catch (error) {
      this.error = messageOf(error)
    } finally {
      this.compiling = false
    }
  }
}

export const pdf = new PdfState()
