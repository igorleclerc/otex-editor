import { t } from '../i18n/index.svelte'
import type { Node } from 'prosemirror-model'
import { schema } from '../editor/schema'
import type { TexFile } from '../editor/to-tex'
import { dialog } from './dialog.svelte'

const STORE = 'trusted'

const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]')
  } catch {
    return []
  }
}

export function hasLatex(doc: Node): boolean {
  let found = false
  doc.descendants((node) => {
    found ||= node.type === schema.nodes.latex_block || node.type === schema.nodes.latex_inline
    return !found
  })
  return found
}

/** Retient un fichier que l'utilisateur a écrit lui-même. */
export function trust(place: string) {
  if (!read().includes(place)) localStorage.setItem(STORE, JSON.stringify([...read(), place]))
}

/**
 * Du LaTeX écrit par quelqu'un d'autre peut, en créant le PDF, écrire des fichiers partout où l'utilisateur
 * en a le droit : Tectonic ne sait pas l'interdire. On demande donc une fois par dossier. Un document créé par
 * OTex, sans commande écrite à la main, ne risque rien.
 */
export async function isTrusted(path: string | null, tex: TexFile | null, doc: Node, canAsk = true): Promise<boolean> {
  const isSafe = !tex || (tex.native && !tex.native.extra.trim() && !hasLatex(doc))
  if (!path || isSafe) return true
  const place = path.replace(/[\\/][^\\/]*$/, '')
  if (read().includes(place) || read().includes(path)) return true
  if (!canAsk) return false
  const answer = await dialog.ask({
    title: "Faites-vous confiance à l'auteur de ce document ?",
    message: t(
      'Il contient des commandes LaTeX, à exécuter pour afficher ses schémas et créer le PDF. Un document malveillant pourrait modifier vos fichiers. Votre réponse vaut pour tout le dossier « {folder} ».',
      { folder: place.split(/[\\/]/).at(-1)! },
    ),
    actions: [
      { id: 'cancel', label: 'Ne pas les exécuter' },
      { id: 'trust', label: 'Faire confiance' },
    ],
    cancel: 'cancel',
  })
  if (answer !== 'trust') return false
  trust(place)
  return true
}
