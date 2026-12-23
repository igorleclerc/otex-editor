import { ENGLISH } from './english'

/** Les langues de l'interface et des documents. */
export type Language = 'fr' | 'en'

/**
 * Le texte français dans cette langue. Sans traduction, il reste tel quel : un nom de police n'en a pas.
 * Deux sens d'un même mot se distinguent par une fin comme « Annuler##undo », qui ne s'affiche pas.
 */
export function translate(text: string, language: Language): string {
  if (language === 'en' && Object.hasOwn(ENGLISH, text)) return ENGLISH[text]
  return text.replace(/##[a-z]+$/, '')
}
