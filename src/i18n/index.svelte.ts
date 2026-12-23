import { translate, type Language } from './translate'

/** L'interface est écrite en français : un texte sert de clé à ses traductions. */
let current = $state<Language>('fr')

export const language = () => current
/** Pour les dates et les nombres. */
export const locale = () => (current === 'fr' ? 'fr-FR' : 'en-US')

export function setLanguage(language: Language) {
  current = language
}

/**
 * Le texte dans la langue de l'interface. `{nom}` y est remplacé par la valeur du même nom.
 * Un pluriel s'écrit « {count} {count|page|pages} ».
 */
export function t(text: string, values?: Record<string, string | number>): string {
  const translated = translate(text, current)
  if (!values) return translated
  return translated.replace(/\{(\w+)(?:\|([^|{}]*)\|([^|{}]*))?\}/g, (whole, name: string, one?: string, many?: string) => {
    if (!Object.hasOwn(values, name)) return whole
    if (one === undefined) return String(values[name])
    // Le français met zéro au singulier, pas l'anglais.
    const isOne = current === 'fr' ? Number(values[name]) < 2 : Number(values[name]) === 1
    return isOne ? one : many!
  })
}
