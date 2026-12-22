import { convertLatexToMarkup } from 'mathlive'

/** Lettres penchées ou droites selon l'usage de LaTeX. En français, MathLive redresserait les grecques et les majuscules. */
export const LETTER_SHAPES = 'tex'

/** Dessine une équation avec les polices de LaTeX. */
export const mathMarkup = (latex: string) => convertLatexToMarkup(latex, { letterShapeStyle: LETTER_SHAPES })
