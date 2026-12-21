/** Pixels par point typographique à 100 %, à l'échelle de la page A4 affichée. */
export const PX_PER_PT = 1.25

/** Polices embarquées dans l'application et disponibles dans LaTeX : l'écran et le PDF seront identiques. */
export const FONTS = {
  'latin-modern-roman': { label: 'Latin Modern Roman', css: "'Latin Modern Roman', serif" },
  'latin-modern-sans': { label: 'Latin Modern Sans', css: "'Latin Modern Sans', sans-serif" },
  'tex-gyre-termes': { label: 'Times (Termes)', css: "'TeX Gyre Termes', serif" },
  'tex-gyre-pagella': { label: 'Palatino (Pagella)', css: "'TeX Gyre Pagella', serif" },
  'tex-gyre-heros': { label: 'Helvetica (Heros)', css: "'TeX Gyre Heros', sans-serif" },
} as const

export type FontId = keyof typeof FONTS
export const DEFAULT_FONT: FontId = 'latin-modern-roman'

export const isFont = (id: unknown): id is FontId => typeof id === 'string' && Object.hasOwn(FONTS, id)

export const fontLabels = Object.values(FONTS).map((font) => font.label)

export const fontByLabel = (label: string): FontId =>
  (Object.keys(FONTS) as FontId[]).find((id) => FONTS[id].label === label) ?? DEFAULT_FONT
