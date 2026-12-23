import { describe, expect, it } from 'vitest'
import { labelId } from './targets'
import { imagePaths, readTex, type TexFiles } from './from-tex'

const PIXEL = { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 100, pixelHeight: 50 }
const FILES: TexFiles = {
  pictures: new Map([['img/a', PIXEL]]),
  sources: [{ key: 'lamport', type: 'book', title: 'LaTeX' }],
}
const read = (body: string, documentClass = 'article') =>
  readTex(`\\documentclass[12pt]{${documentClass}}\n\\begin{document}${body}\\end{document}\n`, FILES)
const nodesOf = (body: string, documentClass?: string) => read(body, documentClass).blocks.map(({ node }) => node)
const show = (body: string) => nodesOf(body).map(String)

describe('lecture d’un fichier .tex', () => {
  it('lit le texte et sa mise en forme', () => {
    expect(show(String.raw`Un \textbf{mot \emph{penché}} et {\bf gras}, l'\'et\'e \`a No\"el~: 10\,\% \og oui\fg{} -- \c{c}a.`)).toEqual([
      'paragraph("Un ", strong("mot "), em(strong("penché")), " et ", strong("gras"), ", l’été à Noël\u00a0: 10\u202f% «\u00a0oui\u00a0» – ça.")'.replace(
        'em(strong("penché"))',
        nodesOf(String.raw`\textbf{\emph{penché}}`)[0].firstChild!.toString(),
      ),
    ])
  })

  it('sépare les paragraphes et ignore les retours à la ligne', () => {
    expect(show('Un\ndeux%\ntrois\n\n\n  Quatre\\\\cinq')).toEqual([
      'paragraph("Un deuxtrois")',
      'paragraph("Quatre", hard_break, "cinq")',
    ])
  })

  it('adapte les titres à la classe du document', () => {
    const body = String.raw`\section{Un}\label{sec:un} \subsection*{Deux} Voir \ref{sec:un}, page~\pageref{sec:un}.`
    const [section, subsection, paragraph] = nodesOf(body)
    expect(section.attrs).toMatchObject({ level: 1, numbered: true, id: expect.stringMatching(/^secun/) })
    expect(subsection.attrs).toMatchObject({ level: 2, numbered: false })
    expect(paragraph.child(1).attrs).toMatchObject({ target: labelId('sec:un'), form: 'number' })
    expect(nodesOf(body, 'report')[0].attrs.level).toBe(2)
    expect(read(body).labels.get(labelId('sec:un'))).toBe('sec:un')
  })

  it('lit les listes, les citations et les équations', () => {
    expect(show(String.raw`\begin{itemize}
      \item Un $x^2$
      \item Deux \begin{enumerate}\item Trois\end{enumerate}
    \end{itemize}`)).toEqual([
      'bullet_list(list_item(paragraph("Un ", inline_equation)), list_item(paragraph("Deux"), ordered_list(list_item(paragraph("Trois")))))',
    ])
    expect(nodesOf(String.raw`Voir \cite[p.~12]{lamport}.`)[0].child(1).attrs.items).toEqual([{ key: 'lamport', page: '12' }])
    const [numbered, plain, aligned] = nodesOf(
      String.raw`\begin{equation}\label{eq:a} a = b \end{equation} \[ c \] \begin{align*} a &= b \\ c &= d \end{align*}`,
    )
    expect(numbered.attrs).toMatchObject({ latex: 'a = b', numbered: true, id: expect.stringMatching(/^eqa/) })
    expect(plain.attrs).toMatchObject({ latex: 'c', numbered: false })
    expect(aligned.type.name).toBe('equation')
  })

  it('lit les images et les tableaux', () => {
    const [figure, table] = nodesOf(String.raw`\begin{figure}[ht]
      \centering
      \includegraphics[width=0.6\textwidth]{img/a}
      \caption{Une image}\label{fig:a}
    \end{figure}
    \begin{table}\centering\caption{Prix}
      \begin{tabular}{|l|r|}\hline Nom & Prix \\ \hline Pain & 1 \\ \hline\end{tabular}
    \end{table}`)
    expect(figure.attrs).toMatchObject({ width: 60, align: 'center', numbered: true, id: expect.stringMatching(/^figa/), pixelWidth: 100 })
    expect(figure.textContent).toBe('Une image')
    expect(table.attrs).toMatchObject({ borders: 'grid', header: true, numbered: true })
    expect(table.child(1).toString()).toBe(
      'table(table_row(table_cell("Nom"), table_cell("Prix")), table_row(table_cell("Pain"), table_cell("1")))',
    )
    expect(imagePaths(String.raw`\includegraphics{a} \includegraphics[width=1cm]{ b.png }`)).toEqual(['a', 'b.png'])
  })

  it('garde en LaTeX ce qu’il ne connaît pas', () => {
    expect(show(String.raw`Un \inconnu[a]{b} mot, \cite{absent}, {\large grand}.`)).toEqual([
      'paragraph("Un ", latex_inline, " mot, ", latex_inline, ", ", latex_inline, ".")',
    ])
    for (const body of [
      String.raw`\begin{figure}\includegraphics{absente}\end{figure}`,
      String.raw`\begin{tabular}{ll}\multicolumn{2}{c}{a}\end{tabular}`,
      String.raw`\begin{itemize}\item[x] a\end{itemize}`,
      String.raw`\begin{verbatim}\end{ {{ % \end{verbatim}`,
      String.raw`\begin{equation} \commande{a} \end{equation}`,
      '\\vspace{1cm}',
    ]) {
      const [block, ...others] = nodesOf(body)
      expect(others, body).toEqual([])
      expect(block.type.name, body).toBe('latex_block')
      expect(block.textContent, body).toBe(body)
    }
  })

  it('ne perd aucun passage du fichier', () => {
    const body = String.raw`
\maketitle % titre
\section{Un} Texte.

\begin{tikzpicture}\draw (0,0);\end{tikzpicture}
Suite \textbf{ici}.
\input{suite}`
    const { blocks, bodyStart, bodyEnd } = read(body)
    const source = `\\documentclass[12pt]{article}\n\\begin{document}${body}\\end{document}\n`
    let position = bodyStart
    for (const { start, end } of blocks) {
      expect(source.slice(position, start).trim()).toMatch(/^(% titre)?$/)
      position = end
    }
    expect(source.slice(position, bodyEnd).trim()).toBe('')
  })

  it('explique ce qui empêche de lire le fichier', () => {
    expect(() => readTex('bonjour', FILES)).toThrow('begin{document}')
    expect(() => read('\n\n\\textbf{a')).toThrow('refermée (ligne 4)')
    expect(() => read('\\begin{itemize} a')).toThrow('manque (ligne 2)')
    expect(() => read('a}')).toThrow('fermée')
  })

  it('lit les citations dans la phrase et la liste des sources', () => {
    const [text, list] = read(String.raw`Selon \textcite[p.~5]{lamport}.

\printbibliography[title={Sources}]`).blocks.map(({ node }) => node)
    expect(text.child(1).attrs.items).toEqual([{ key: 'lamport', page: '5', prose: true }])
    expect(list.attrs.title).toBe('Sources')
  })
})
