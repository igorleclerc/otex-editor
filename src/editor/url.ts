const SCHEMES = ['http:', 'https:', 'mailto:']

/** Une adresse qu'un document a le droit de contenir : web ou courriel. */
export function isSafeUrl(value: unknown): value is string {
  if (typeof value !== 'string' || /[\s\p{Cc}]/u.test(value)) return false
  try {
    return SCHEMES.includes(new URL(value).protocol)
  } catch {
    return false
  }
}

/** Complète une adresse tapée sans « https:// » ou « mailto: ». `null` si ce n'en est pas une. */
export function cleanUrl(text: string): string | null {
  const url = text.trim()
  if (isSafeUrl(url)) return url
  if (/^[^\s@/:]+@[^\s@/]+\.[^\s@/]+$/.test(url)) return `mailto:${url}`
  const guess = `https://${url}`
  // Un domaine a un point suivi de lettres : « exemple.fr », mais pas « 3.14 ».
  return /^[^\s/:@]+\.\p{L}{2,}([/:?#]\S*)?$/u.test(url) && isSafeUrl(guess) ? guess : null
}
