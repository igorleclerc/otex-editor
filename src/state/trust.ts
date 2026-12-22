import type { Node } from 'prosemirror-model'
import { schema } from '../editor/schema'
import { dialog } from './dialog.svelte'

const STORE = 'trusted'

const read = (): string[] => {
  try {
    return JSON.parse(localStorage.getItem(STORE) ?? '[]')
  } catch {
    return []
  }
}

function hasLatex(doc: Node): boolean {
  let found = false
  doc.descendants((node) => {
    found ||= node.type === schema.nodes.latex_block || node.type === schema.nodes.latex_inline
    return !found
  })
  return found
}

/**
 * Du LaTeX écrit par quelqu'un d'autre peut, en créant le PDF, écrire des fichiers partout où l'utilisateur
 * en a le droit : Tectonic ne sait pas l'interdire. On demande donc une fois par dossier, ou par document `.otex`.
 */
export async function isTrusted(path: string | null, isTex: boolean, doc: Node): Promise<boolean> {
  if (!path || !(isTex || hasLatex(doc))) return true
  const place = isTex ? path.replace(/[\\/][^\\/]*$/, '') : path
  if (read().includes(place)) return true
  const answer = await dialog.ask({
    title: "Faites-vous confiance à l'auteur de ce document ?",
    message: `Il contient des commandes LaTeX, à exécuter pour afficher ses schémas et créer le PDF. Un document malveillant pourrait modifier vos fichiers. ${isTex ? `Votre réponse vaut pour tout le dossier « ${place.split(/[\\/]/).at(-1)} ».` : ''}`.trim(),
    actions: [
      { id: 'cancel', label: 'Ne pas les exécuter' },
      { id: 'trust', label: 'Faire confiance' },
    ],
    cancel: 'cancel',
  })
  if (answer !== 'trust') return false
  localStorage.setItem(STORE, JSON.stringify([...read(), place]))
  return true
}
