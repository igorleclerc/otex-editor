/** La couleur principale choisie, déclinée pour rester lisible dans chaque thème. */

export const DEFAULT_ACCENT = '#1a5bbe'

export const ACCENTS: { color: string; label: string }[] = [
  { color: DEFAULT_ACCENT, label: 'Bleu' },
  { color: '#0b7285', label: 'Turquoise' },
  { color: '#1b7f4b', label: 'Vert' },
  { color: '#b45309', label: 'Orange' },
  { color: '#c0271d', label: 'Rouge' },
  { color: '#be2369', label: 'Rose' },
  { color: '#7c3aba', label: 'Violet' },
  { color: '#4b5563', label: 'Graphite' },
]

type Rgb = [number, number, number]

const parse = (hex: string) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16)) as Rgb
const format = (rgb: Rgb) => `#${rgb.map((part) => Math.round(part).toString(16).padStart(2, '0')).join('')}`
const mix = (from: Rgb, to: Rgb, amount: number) => from.map((part, i) => part + (to[i] - part) * amount) as Rgb

/** Luminance relative et contraste, selon les règles d'accessibilité WCAG. */
const luminance = (rgb: Rgb) => {
  const [r, g, b] = rgb.map((part) => (part <= 10 ? part / 3294 : ((part / 255 + 0.055) / 1.055) ** 2.4))
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}
export function contrast(first: string, second: string): number {
  const [dark, light] = [first, second].map((hex) => luminance(parse(hex))).sort((a, b) => a - b)
  return (light + 0.05) / (dark + 0.05)
}

/** Le minimum pour lire un petit texte. */
const READABLE = 4.5
const WHITE: Rgb = [255, 255, 255]
const BLACK: Rgb = [0, 0, 0]

/** Rapproche la couleur de `towards` jusqu'à ce que `isReadable` soit satisfait. */
function adjust(color: Rgb, towards: Rgb, isReadable: (hex: string) => boolean): string {
  let amount = 0
  while (amount < 1 && !isReadable(format(mix(color, towards, amount)))) amount += 0.02
  return format(mix(color, towards, Math.min(amount, 1)))
}

/** Les couleurs de la charte à remplacer. Le bleu d'origine n'en remplace aucune. */
export function accentTokens(chosen: string): Record<string, string> {
  if (chosen.toLowerCase() === DEFAULT_ACCENT) return {}
  const color = parse(chosen)
  const lightSoft = format(mix(color, WHITE, 0.86))
  const light = adjust(color, BLACK, (hex) => contrast(hex, '#f3f3f3') >= READABLE && contrast(hex, lightSoft) >= READABLE)
  // Sur le fond le plus clair du thème sombre.
  const darkSoft = format(mix(parse('#202020'), color, 0.3))
  const dark = adjust(color, WHITE, (hex) => contrast(hex, '#2e2e2e') >= READABLE && contrast(hex, darkSoft) >= READABLE)
  return {
    '--accent-light': light,
    '--accent-soft-light': lightSoft,
    '--accent-dark': dark,
    '--on-accent-dark': format(mix(parse(dark), BLACK, 0.88)),
    '--accent-soft-dark': darkSoft,
  }
}
