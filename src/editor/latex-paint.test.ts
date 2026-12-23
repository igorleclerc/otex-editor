import { describe as suite, expect, it } from 'vitest'
import { expand, readDefinitions, resolveColor } from './latex-macros'
import { paint, paintedText, type PaintContext, type Painted, type PaintedElement } from './latex-paint'

const PREAMBLE = String.raw`
\newcommand{\atlas}{\textsc{Atlas}}
\newcommand{\acompleter}[1]{\textcolor{red}{[À compléter : #1]}}
\newcommand{\note}[2][Note]{#1 : #2}
\newcommand{\sep}{\addlinespace[2pt]\arrayrulecolor{black!20}\midrule\arrayrulecolor{black}}
\newenvironment{encadre}[1]{\begin{center}\textbf{#1}\par}{\end{center}}
\newcolumntype{L}{>{\raggedright\arraybackslash}X}
\definecolor{nuit}{HTML}{102030}
\def\duo#1#2{#2 et #1}
\let\ancien\textbf`

const context = (preamble = PREAMBLE): PaintContext => {
  const counts = { figure: 0, table: 0, equation: 0 }
  return {
    definitions: readDefinitions(preamble),
    pictures: new Map([['logo.png', { src: 'data:image/png;base64,AA', pixelWidth: 10, pixelHeight: 10 }]]),
    isFrench: true,
    fontSize: 11,
    textWidth: 568,
    textHeight: 900,
    captionNames: { figure: 'Figure', table: 'Tableau' },
    nextNumber: (kind) => String(++counts[kind]),
    reference: (label) => (label === 'fig:a' ? '3' : null),
    citation: (items) => (items[0].key === 'connu' ? [{ text: '(Nom, 2026)' }] : null),
  }
}
const read = (latex: string, isInline = false) => paint(latex, context(), isInline)!
const text = (latex: string) => paintedText(read(latex, true).children)
const all = (painted: Painted[], tag: string): PaintedElement[] =>
  painted.flatMap((part) => (typeof part === 'object' && 'tag' in part ? [...(part.tag === tag ? [part] : []), ...all(part.children, tag)] : []))

suite('commandes de l’auteur', () => {
  it('les remplace par leur contenu', () => {
    expect(text(String.raw`\atlas{} en bref`)).toBe('Atlas en bref')
    expect(text(String.raw`\acompleter{le \atlas}`)).toBe('[À compléter : le Atlas]')
    expect(text(String.raw`\note{un}, \note[Ici]{deux}`)).toBe('Note : un, Ici : deux')
    expect(text(String.raw`\duo{a}{b} \ancien{c}`)).toBe('b et a c')
    expect(read(String.raw`\acompleter{x}`).isExact).toBe(true)
  })

  it('s’arrête sur une commande qui se contient elle-même', () => {
    expect(() => expand('\\a', readDefinitions('\\newcommand{\\a}{\\a\\a}'))).toThrow(RangeError)
    // Le reste du passage se lit quand même.
    const painting = paint('\\a{} suite', context('\\newcommand{\\a}{x\\a}'))!
    expect(paintedText(painting.children).trim()).toBe('suite')
    expect(paint('{', context())).toBeNull()
  })

  it('comprend un nouveau nom pour une commande que l’auteur redéfinit', () => {
    const { latex } = expand('\\emph{a}', readDefinitions('\\let\\vieux\\emph\\renewcommand{\\emph}[1]{\\vieux{\\textbf{#1}}}'))
    expect(latex).toBe('\\emph{\\textbf{a}}')
  })

  it('mélange les couleurs', () => {
    expect(resolveColor('blue!10', new Map())).toBe('#e6e6ff')
    expect(resolveColor('nuit', readDefinitions(PREAMBLE).colors)).toBe('#102030')
    expect(resolveColor('inconnue', new Map())).toBeNull()
  })
})

suite('dessin sans LaTeX', () => {
  it('montre un encadré avec ses réglages', () => {
    const { children, isExact } = read(String.raw`\begin{minipage}{\textwidth}
\small\leftskip=1.2em\rightskip=1.2em
\textbf{\atlas{} en bref.} Un projet \& un essai.
\end{minipage}`)
    expect(isExact).toBe(true)
    expect(paintedText(children).trim()).toBe('Atlas en bref. Un projet & un essai.')
    const paragraph = all(children, 'div').find(({ class: name }) => name === 'par')!
    expect(paragraph.style).toMatchObject({ 'padding-left': '1.2em', 'padding-right': '1.2em', 'font-size': '12.5px' })
  })

  it('montre un tableau avec ses filets, sa légende et ses commandes', () => {
    const { children, isExact } = read(String.raw`\begin{table}[ht]
\centering
\small
\caption{Défauts observés.}
\label{tab:defauts}
\renewcommand{\arraystretch}{1.25}
\begin{tabularx}{\textwidth}{@{}>{\raggedright\arraybackslash}p{3.6cm} L >{\raggedright\arraybackslash}X@{}}
\toprule
\textbf{Défaut} & \textbf{Description} & \textbf{Effet} \\
\midrule
Mauvais aiguillage & Le ticket. & Délai. \\
\sep
Faux positif\footnotemark & Aucune action. & Bruit. \\
\bottomrule
\end{tabularx}
\end{table}`)
    expect(isExact).toBe(true)
    expect(all(children, 'figcaption')[0].attributes).toEqual({ 'data-number': 'Tableau 1' })
    const [table] = all(children, 'table')
    expect(table.style).toMatchObject({ width: '100%', '--stretch': '1.25' })
    const [, ...rows] = all([table], 'tr')
    expect(rows.map((row) => all([row], 'td').map((cell) => paintedText([cell])))).toEqual([
      ['Défaut', 'Description', 'Effet'],
      ['Mauvais aiguillage', 'Le ticket.', 'Délai.'],
      ['Faux positif', 'Aucune action.', 'Bruit.'],
    ])
    const styles = rows.map((row) => all([row], 'td')[0].style!)
    expect(styles[0]).toMatchObject({ 'border-top': '1.2px solid currentColor', 'text-align': 'left' })
    expect(styles[2]).toMatchObject({ 'border-top': '0.75px solid #cccccc', 'border-bottom': '1.2px solid #000000' })
  })

  it('fusionne des cellules', () => {
    const { children } = read(String.raw`\begin{tabular}{|l|c|r|}\hline
\multicolumn{2}{|c|}{Large} & c \\ \cline{1-2}
\multirow{2}{*}{Haut} & b & c \\ & e & f \\ \hline\end{tabular}`)
    const [, ...rows] = all(children, 'tr')
    expect(rows.map((row) => all([row], 'td').map((cell) => paintedText([cell])))).toEqual([['Large', 'c'], ['Haut', 'b', 'c'], ['e', 'f']])
    expect(all([rows[1]], 'td')[0].attributes).toEqual({ rowspan: '2' })
  })

  it('ne répète pas l’en-tête d’un long tableau', () => {
    const { children } = read(String.raw`\begin{longtable}{ll}\caption{Long}\\ \toprule A & B \\ \midrule \endfirsthead
\toprule A & B \\ \midrule \endhead \bottomrule \endlastfoot 1 & 2 \\ 3 & 4 \\ \end{longtable}`)
    const [, ...rows] = all(children, 'tr')
    expect(rows.map((row) => paintedText([row]))).toEqual(['AB', '12', '34'])
    expect(all([rows[1]], 'td')[0].style).toHaveProperty('border-top')
    expect(all([rows[2]], 'td')[0].style).toHaveProperty('border-bottom')
  })

  it('montre une page de garde', () => {
    const { children, isExact, isFullPage } = read(String.raw`\begin{titlepage}\thispagestyle{empty}
\noindent\includegraphics[height=1.1cm]{logo.png}\hfill\includegraphics[height=1cm]{logo.png}

\vspace*{4cm}
\begin{center}{\LARGE\bfseries \atlas{} : un titre\\[0.3em] long\par}\end{center}
\vfill Bas\end{titlepage}`)
    expect([isExact, isFullPage]).toEqual([true, true])
    expect(all(children, 'img')).toHaveLength(2)
    expect(all(children, 'div').filter(({ class: name }) => name === 'fill')).toHaveLength(1)
    expect(paintedText(children)).toContain('Atlas : un titre')
  })

  it('mesure les boîtes d’après celle qui les contient', () => {
    const { children } = read(String.raw`\fbox{\parbox{0.5\textwidth}{\centering a\\[0.3em] b}} \begin{minipage}{0.5\textwidth}\begin{minipage}{0.5\linewidth}c\end{minipage} d\end{minipage}`)
    const widths = all(children, 'span').filter(({ class: name, style }) => name === 'box' && style?.width).map(({ style }) => style!.width)
    expect(widths).toEqual(['284px', '284px', '142px'])
    const [centered] = all(children, 'div').filter(({ style }) => style?.['text-align'] === 'center')
    expect(paintedText([centered])).toBe('ab')
  })

  it('laisse la place d’un schéma, et lit ce qui l’entoure', () => {
    const { children, isExact } = read(String.raw`\begin{figure}\centering\begin{tikzpicture}\draw (0,0);\end{tikzpicture}\caption{Le flux, voir \ref{fig:a}}\end{figure}`)
    expect(isExact).toBe(false)
    expect(paintedText(children)).toBe('Le flux, voir 3')
  })

  it('n’écrit jamais de code, même devant l’inconnu', () => {
    const painting = read(String.raw`Un \bidule[x]{mot} et \begin{truc}un autre\end{truc}, \parencite{perdue}, \parencite[12]{connu}`)
    expect(painting.isExact).toBe(false)
    expect(paintedText(painting.children)).toBe('Un mot etun autre, (perdue), (Nom, 2026)')
  })

  it('ne montre rien d’un simple réglage', () => {
    for (const latex of ['\\noindent', '\\setcounter{page}{1}', '\\bibliographystyle{plain}', '\\newcommand{\\x}{y}', '\\thispagestyle{empty}']) {
      expect(read(latex)).toMatchObject({ children: [], isExact: true })
    }
  })
})

suite('la largeur des tableaux', () => {
  it('partage la place entre les colonnes X, sans l’espace que « @{} » retire au bord', () => {
    const { children } = paint('\\begin{tabularx}{\\textwidth}{@{}p{3cm}XX@{}}\\toprule a & b & c \\\\ \\bottomrule\\end{tabularx}', context(), false)!
    const cells = all(children, 'td')
    expect(cells[0].style).toMatchObject({ 'padding-left': '0' })
    expect(cells[2].style).toMatchObject({ 'padding-right': '0' })
    const widths = cells.slice(0, 3).map(({ style }) => Number.parseFloat(style!.width))
    expect(widths[1]).toBe(widths[2])
    // Trois colonnes et quatre espaces entre elles remplissent la ligne.
    expect(widths[0] + widths[1] + widths[2] + 4 * 7.5).toBeCloseTo(568, 0)
  })
})
