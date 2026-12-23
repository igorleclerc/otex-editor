export const isMac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac OS')

/** Là où l'usage du Mac n'est pas celui de Windows. Cmd+H y masque l'application. */
const ON_MAC: Record<string, string> = { 'Ctrl+H': 'Ctrl+Maj+H', 'Ctrl+Y': 'Ctrl+Maj+Z' }
const SYMBOLS: Record<string, string> = { Alt: '⌥', Maj: '⇧', Shift: '⇧', Ctrl: '⌘', Entrée: '↩' }

/** Les touches d'un raccourci : « Ctrl+Maj+S » donne « Ctrl », « Maj », « S », ou « ⇧ », « ⌘ », « S » sur Mac. */
export function keysOf(shortcut: string, mac = isMac): string[] {
  const split = (text: string) => text.split(/\+(?=.)/)
  if (!mac) return split(shortcut)
  const keys = split(ON_MAC[shortcut] ?? shortcut)
  const modifiers = ['Alt', 'Maj', 'Shift', 'Ctrl'].filter((name) => keys.includes(name))
  return [...modifiers, keys.at(-1)!].map((key) => SYMBOLS[key] ?? key)
}

/** Écrit les raccourcis d'un texte comme le fait le système : « Gras (Ctrl+B) » devient « Gras (⌘B) » sur Mac. */
export const withKeys = (text: string, mac = isMac) =>
  mac ? text.replace(/(?:(?:Ctrl|Alt|Maj|Shift)\+)+(?:F\d|[^\s)])/g, (shortcut) => keysOf(shortcut, true).join('')) : text
