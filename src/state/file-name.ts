/** Nom de fichier proposé : le premier titre, sans les caractères interdits par Windows. */
export function suggestName(title: string | undefined, extension = 'tex'): string {
  const name = (title ?? '')
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
  return `${name || 'Document'}.${extension}`
}

/** Le fichier de sources qui accompagne un document, sous un nom que LaTeX sait lire. */
export const bibliographyName = (path: string): string =>
  `${path
    .split(/[\\/]/)
    .at(-1)!
    .replace(/\.tex$/i, '')
    .replace(/[%#{}~$&^\\,]/g, '-')}.bib`
