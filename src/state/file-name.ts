/** Nom de fichier proposé : le premier titre, sans les caractères interdits par Windows. */
export function suggestName(title: string | undefined): string {
  const name = (title ?? '')
    .replace(/[\\/:*?"<>|\p{Cc}]/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 80)
    .replace(/[. ]+$/, '')
  return `${name || 'Document'}.otex`
}
