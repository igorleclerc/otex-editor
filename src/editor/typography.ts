/** Pixels par millimètre à 100 % : une feuille A4 fait 744 pixels de large. */
export const PX_PER_MM = 3.543

/** Pixels par point typographique à 100 %, à l'échelle de la page A4 affichée. */
export const PX_PER_PT = 1.25

/** Fichiers d'une police dans la distribution LaTeX de Tectonic. */
interface FontFiles {
  regular: string
  bold: string
  italic: string
  boldItalic: string
  smallCaps?: string
}

const gyre = (name: string): FontFiles => ({
  regular: `texgyre${name}-regular.otf`,
  bold: `texgyre${name}-bold.otf`,
  italic: `texgyre${name}-italic.otf`,
  boldItalic: `texgyre${name}-bolditalic.otf`,
})

/** Polices embarquées dans l'application et disponibles dans LaTeX : l'écran et le PDF utilisent les mêmes. */
export const FONTS = {
  'latin-modern-roman': { label: 'Latin Modern Roman', css: "'Latin Modern Roman', serif", files: {
      regular: 'lmroman10-regular.otf',
      bold: 'lmroman10-bold.otf',
      italic: 'lmroman10-italic.otf',
      boldItalic: 'lmroman10-bolditalic.otf',
      smallCaps: 'lmromancaps10-regular.otf',
    } },
  'latin-modern-sans': { label: 'Latin Modern Sans', css: "'Latin Modern Sans', sans-serif", files: {
      regular: 'lmsans10-regular.otf',
      bold: 'lmsans10-bold.otf',
      italic: 'lmsans10-oblique.otf',
      boldItalic: 'lmsans10-boldoblique.otf',
    } },
  'tex-gyre-termes': { label: 'Times (Termes)', css: "'TeX Gyre Termes', serif", files: gyre('termes') },
  'tex-gyre-pagella': { label: 'Palatino (Pagella)', css: "'TeX Gyre Pagella', serif", files: gyre('pagella') },
  'tex-gyre-heros': { label: 'Helvetica (Heros)', css: "'TeX Gyre Heros', sans-serif", files: gyre('heros') },
} satisfies Record<string, { label: string; css: string; files: FontFiles }>

export type FontId = keyof typeof FONTS
export const DEFAULT_FONT: FontId = 'latin-modern-roman'

export const isFont = (id: unknown): id is FontId => typeof id === 'string' && Object.hasOwn(FONTS, id)

export const fontLabels = Object.values(FONTS).map((font) => font.label)

export const fontByLabel = (label: string): FontId =>
  (Object.keys(FONTS) as FontId[]).find((id) => FONTS[id].label === label) ?? DEFAULT_FONT

/** Rapport entre la hauteur de ligne et la taille du texte. L'interligne simple de LaTeX vaut 1,2. */
export const lineHeightOf = (lineSpacing: number) => (lineSpacing === 1 ? 1.2 : lineSpacing)

/** Taille des notes de bas de page par rapport au texte. */
export const NOTE_SCALE = 0.85
