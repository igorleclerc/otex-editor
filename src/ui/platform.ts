export const isMac = typeof navigator !== 'undefined' && navigator.userAgent.includes('Mac OS')

/** Là où l'usage du Mac n'est pas celui de Windows. Cmd+H y masque l'application. */
const MAC_ONLY: Record<string, string> = { 'Ctrl+H': '⇧⌘H', 'Ctrl+Y': '⇧⌘Z' }

/** Écrit les raccourcis d'un texte comme le fait le système : « Ctrl+Maj+S » devient « ⇧⌘S » sur Mac. */
export function keys(text: string, mac = isMac): string {
  if (!mac) return text
  return text
    .replace(/Ctrl\+[HY]\b/g, (shortcut) => MAC_ONLY[shortcut])
    .replace(/(Ctrl\+)?(Alt\+)?(Maj\+)?/g, (_, ctrl, alt, shift) => `${alt ? '⌥' : ''}${shift ? '⇧' : ''}${ctrl ? '⌘' : ''}`)
}
