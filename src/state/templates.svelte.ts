import { invoke, isTauri } from '@tauri-apps/api/core'
import type { Node } from 'prosemirror-model'
import { startOf } from '../editor/own-templates'

/** Ce que l'écran d'accueil sait d'un modèle sans l'ouvrir. */
export interface TemplateDetails {
  /** Le document emploie d'autres fichiers : il lui faut un dossier dès le départ. */
  needsFolder: boolean
  /** L'utilisateur fait confiance à l'auteur des commandes LaTeX. */
  isTrusted: boolean
  /** Le début du document, en JSON. */
  preview: unknown
}

export interface OwnTemplate extends TemplateDetails {
  id: string
  /** Le fichier du modèle, dans le dossier de l'application. */
  path: string
  name: string
  /** En millisecondes depuis 1970. */
  created: number
}

/** Une vignette n'a pas besoin de l'image entière. */
const THUMBNAIL_WIDTH = 320
const LARGEST_IMAGE = 60_000

async function shrink(src: string): Promise<string> {
  if (src.length <= LARGEST_IMAGE) return src
  const image = new Image()
  image.src = src
  await image.decode()
  const canvas = document.createElement('canvas')
  const scale = Math.min(1, THUMBNAIL_WIDTH / image.naturalWidth)
  canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
  canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
  canvas.getContext('2d')!.drawImage(image, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/png')
}

async function previewOf(doc: Node): Promise<unknown> {
  const json = JSON.stringify(startOf(doc).toJSON())
  const sources = [...new Set(json.match(/data:image\/(?:png|jpeg);base64,[A-Za-z0-9+/=]+/g))]
  const small = new Map(await Promise.all(sources.map(async (src) => [src, await shrink(src).catch(() => src)] as const)))
  return JSON.parse(json, (_, value) => (typeof value === 'string' ? (small.get(value) ?? value) : value))
}

export const detailsOf = async (doc: Node, needsFolder: boolean, isTrusted: boolean): Promise<TemplateDetails> => ({
  needsFolder,
  isTrusted,
  preview: await previewOf(doc),
})

/** Les modèles de l'utilisateur. */
class TemplatesState {
  list = $state.raw<OwnTemplate[]>([])
  /** La fenêtre « Enregistrer comme modèle ». */
  isSaving = $state(false)

  load = async () => {
    if (!isTauri()) return
    try {
      this.list = await invoke<OwnTemplate[]>('list_templates')
    } catch (error) {
      console.error(error)
    }
  }

  /** Le modèle enregistré dans ce fichier. */
  at = (path: string | null) => this.list.find((template) => template.path === path)

  openDialog = () => {
    this.isSaving = true
  }
  closeDialog = () => {
    this.isSaving = false
  }

  async update(id: string, change: { name?: string; details?: TemplateDetails }) {
    await invoke('update_template', { id, name: change.name ?? null, details: change.details ?? null })
    await this.load()
  }

  async remove(id: string) {
    await invoke('delete_template', { id })
    await this.load()
  }
}

export const templates = new TemplatesState()
