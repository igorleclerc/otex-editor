import type { Mark, Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { escapeLatex, toLatex } from './latex'
import { sampleDocument } from './sample'
import { schema } from './schema'

const { marks } = schema
const text = (value: string, ...applied: Mark[]) => schema.text(value, applied)
const paragraph = (...content: Node[]) => schema.node('paragraph', null, content)
const heading = (attrs: object, ...content: Node[]) => schema.node('heading', attrs, content)
const breakPage = () => schema.node('page_break')

/** Le corps du document, sans le préambule. */
function body(...content: Node[]) {
  const { source: latex } = toLatex(schema.node('doc', null, content))
  return latex.slice(latex.indexOf('\\begin{document}') + 17, latex.indexOf('\n\\end{document}'))
}

describe('texte', () => {
  it('ne laisse passer aucune commande', () => {
    expect(escapeLatex('\\input{x} 50 % & $a_1^2$ #~')).toBe(
      '\\textbackslash{}input\\{x\\} 50 \\% \\& \\$a\\_1\\textasciicircum{}2\\$ \\#\\textasciitilde{}',
    )
  })

  it('garde les signes que LaTeX fusionnerait', () => {
    expect(escapeLatex("--- << ''")).toBe("-{}-{}- <{}< '{}'")
  })

  it('traduit les espaces insécables et retire les caractères de contrôle', () => {
    expect(escapeLatex('a\u00a0:\u202f; b\u0007c\n')).toBe('a~:\\,; b c ')
  })
})

describe('mise en forme', () => {
  it('souligne au plus près du texte pour que la ligne puisse être coupée', () => {
    const applied = [marks.strong.create(), marks.underline.create()]
    expect(body(paragraph(text('a'), text('b', ...applied)))).toBe('{}a\\textbf{\\uline{b}}\\par')
  })

  it("règle l'interligne d'un paragraphe entièrement agrandi", () => {
    const large = marks.font_size.create({ size: 20 })
    expect(body(paragraph(text('a', large)))).toContain('{\\fontsize{20}{30}\\selectfont {}')
  })

  it('ne déclare que les polices utilisées', () => {
    const heros = marks.font_family.create({ font: 'tex-gyre-heros' })
    const { source: latex } = toLatex(schema.node('doc', null, paragraph(text('a', heros))))
    expect(latex).toContain('\\newfontfamily\\otextexgyreheros{texgyreheros-regular.otf}')
    expect(latex).toContain('{\\otextexgyreheros a}')
    expect(latex).not.toContain('termes')
  })
})

describe('figures', () => {
  const png = 'data:image/png;base64,iVBORw0KGgo='
  const figure = (attrs: object, ...caption: Node[]) =>
    schema.node('figure', { src: png, pixelWidth: 200, pixelHeight: 100, ...attrs }, schema.node('caption', null, caption))

  it('numérote la légende et ne donne chaque image qu\'une fois', () => {
    const doc = schema.node('doc', null, [figure({ width: 50 }, text('A & B')), figure({ numbered: false })])
    const { source, images } = toLatex(doc)
    expect(images).toEqual([{ name: 'image-1.png', data: 'iVBORw0KGgo=' }])
    expect(source).toContain('\\includegraphics[width=226.4pt]{image-1.png}\n\\caption[{A \\& B}]{A \\& B}')
    expect(source.match(/\\caption[[*{]/g)).toHaveLength(1)
  })

  it("aligne l'image et sa légende du même côté", () => {
    const latex = body(figure({ align: 'right' }, text('A')))
    expect(latex).toContain('[H]\n\\raggedleft\n')
    expect(latex).toContain('\\captionsetup{justification=raggedleft}\n\\caption')
  })

  it('partage la largeur entre des images côte à côte', () => {
    const latex = body(schema.node('figure_row', null, [figure({}, text('A')), figure({ width: 20 }, text('B'))]))
    expect(latex.match(/begin{figure}/g)).toHaveLength(1)
    expect(latex.match(/begin{minipage}\[t]{218.4pt}/g)).toHaveLength(2)
    expect(latex).toContain('width=218.4pt')
    expect(latex).toContain('width=90.56pt')
  })

  it('réduit une image trop haute pour la page', () => {
    expect(body(figure({ pixelHeight: 2000 }))).toContain('width=55.94pt')
  })
})

describe('blocs', () => {
  it('distingue les titres numérotés des autres, qui restent dans la table des matières', () => {
    expect(body(heading({ level: 1 }, text('A & B')))).toBe('\\chapter[{A \\& B}]{A \\& B}')
    expect(body(heading({ level: 2, numbered: false }, text('Fin')))).toBe(
      '\\section*{Fin}\n\\addcontentsline{toc}{section}{Fin}',
    )
  })

  it('imbrique les listes', () => {
    const item = (...content: Node[]) => schema.node('list_item', null, content)
    const inner = schema.node('ordered_list', null, item(paragraph(text('b'))))
    expect(body(schema.node('bullet_list', null, item(paragraph(text('a')), inner)))).toBe(
      '\\begin{itemize}\n\\item{}{}a\\par\n\n\\begin{enumerate}\n\\item{}{}b\\par\n\\end{enumerate}\n\\end{itemize}',
    )
  })

  it('garde une page vide entre deux sauts de page', () => {
    expect(body(breakPage(), paragraph(text('a')), breakPage(), breakPage(), paragraph())).toBe(
      '\\mbox{}\\newpage\n\n{}a\\par\n\n\\newpage\n\n\\mbox{}\\newpage\n\n\\mbox{}\\par',
    )
  })

  it("traduit tout le document d'exemple", () => {
    expect(() => toLatex(sampleDocument)).not.toThrow()
  })
})
