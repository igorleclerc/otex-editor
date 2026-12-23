import { invoke } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { keepParts } from '../editor/parts'
import type { Source } from '../editor/sources'
import { writeTex, type TexFile } from '../editor/to-tex'

/** Une pause dans la frappe suffit, mais une longue frappe n'attend pas indéfiniment. */
const PAUSE = 2000
const LONGEST_WAIT = 15_000

export interface Recovered {
  /** Le fichier d'où se lisent les images. */
  path: string
  has_file: boolean
  contents: string
  sources: Source[] | null
}

interface Draft {
  doc: Node
  tex: TexFile
  path: string | null
  name: string
}

/** La copie de secours du document ouvert. Un échec n'empêche pas d'écrire. */
class Recovery {
  #id: string = crypto.randomUUID()
  /** Les images déjà dans la copie. */
  #kept = new Set<string>()
  #draft: Draft | null = null
  /** Ce qui est déjà dans la copie, ou en route vers elle. */
  #last: Node | null = null
  #timer: ReturnType<typeof setTimeout> | undefined
  /** Le moment de la première modification qui n'est pas encore dans la copie. */
  #since = 0
  /** Les écritures et les suppressions se suivent dans l'ordre. */
  #queue: Promise<unknown> = Promise.resolve()
  #isKept = false

  #enqueue(command: string, args: Record<string, unknown>) {
    const run = this.#queue.then(() => invoke(command, args))
    this.#queue = run.catch((error) => console.warn(error))
    return run
  }

  /** Un autre document s'ouvre. `id` est la copie d'où il vient. */
  start(id?: string) {
    if (!id) void this.clear()
    this.#cancel()
    this.#id = id ?? crypto.randomUUID()
    this.#kept.clear()
    this.#isKept = !!id
  }

  #cancel() {
    clearTimeout(this.#timer)
    this.#draft = null
    this.#last = null
  }

  schedule(doc: Node, tex: TexFile, path: string | null, name: string) {
    if (doc === (this.#draft?.doc ?? this.#last)) return
    if (!this.#draft) this.#since = Date.now()
    this.#draft = { doc, tex, path, name }
    clearTimeout(this.#timer)
    this.#timer = setTimeout(() => this.#write(), Math.min(PAUSE, Math.max(0, this.#since + LONGEST_WAIT - Date.now())))
  }

  #write() {
    const { doc, tex, path, name } = this.#draft!
    this.#draft = null
    this.#last = doc
    try {
      const { source, images } = writeTex(doc, tex)
      const missing = images.filter(({ path }) => !this.#kept.has(path))
      const kept = this.#kept
      this.#isKept = true
      this.#enqueue('keep_recovery', {
        id: this.#id,
        name,
        origin: path,
        contents: keepParts(source, tex.parts),
        images: missing,
        sources: tex.native ? doc.attrs.sources : null,
      }).then(
        () => missing.forEach(({ path }) => kept.add(path)),
        () => {},
      )
    } catch (error) {
      console.warn(error)
    }
  }

  /** Le document est enregistré ou abandonné. */
  async clear() {
    this.#cancel()
    if (!this.#isKept) return
    this.#isKept = false
    this.#kept = new Set()
    await this.drop(this.#id)
  }

  async drop(id: string) {
    await this.#enqueue('drop_recovery', { id }).catch(() => {})
  }

  async list() {
    return invoke<{ id: string; name: string; saved: number }[]>('list_recoveries').catch(() => [])
  }

  open(id: string) {
    return invoke<Recovered>('open_recovery', { id })
  }
}

export const recovery = new Recovery()
