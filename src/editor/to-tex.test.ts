import { EditorState } from 'prosemirror-state'
import type { Node } from 'prosemirror-model'
import { describe, expect, it } from 'vitest'
import { readTex, type TexFiles } from './from-tex'
import { schema } from './schema'
import { texRefusal, writeTex, type TexFile } from './to-tex'

const { nodes } = schema
const PIXEL = { src: 'data:image/png;base64,iVBORw0KGgo=', pixelWidth: 100, pixelHeight: 50 }
const FILES: TexFiles = { pictures: new Map([['img/a', PIXEL]]), sources: [{ key: 'lamport', type: 'book', title: 'LaTeX' }] }

function open(source: string): { file: TexFile; doc: Node } {
  const tex = readTex(source, FILES)
  const doc = nodes.doc.create(tex.settings, tex.blocks.map(({ node }) => node))
  return { file: { ...tex, source, images: new Map([[PIXEL.src, 'img/a']]) }, doc }
}

const SOURCE = String.raw`% Mon article
\documentclass{article}
\usepackage[utf8]{inputenc}

\begin{document}
\maketitle   % deux   espaces

\section{Un}\label{sec:un} Texte    mal
 aligné, voir \ref{sec:un}. % note
\begin{itemize}
	\item un
\end{itemize}


\begin{figure}[ht]\centering\includegraphics[width=.5\textwidth]{img/a}\caption{A}\end{figure}
Fin \textbf{grasse}.
\end{document}
Après.
`

describe('écriture d’un fichier .tex', () => {
  it('recopie à l’identique ce qui n’a pas changé', () => {
    const { file, doc } = open(SOURCE)
    expect(doc.childCount).toBe(6)
    expect(writeTex(doc, file)).toMatchObject({ source: SOURCE, images: [] })
    const longer = doc.copy(doc.content.addToEnd(nodes.paragraph.create()))
    expect(writeTex(longer, file).source).toBe(SOURCE)
  })

  it('ne réécrit que le passage modifié', () => {
    const { file, doc } = open(SOURCE)
    const state = EditorState.create({ doc })
    const end = doc.content.size - 1
    const changed = state.apply(state.tr.insertText(' Ajout à 50 % & l’été', end)).doc
    expect(writeTex(changed, file).source).toBe(SOURCE.replace('{grasse}.', String.raw`{grasse}. Ajout à 50 \% \& l'été`))

    const title = state.apply(state.tr.insertText('Titre ', doc.firstChild!.nodeSize + 1)).doc
    expect(writeTex(title, file).source).toBe(SOURCE.replace('{Un}\\label{sec:un} ', '{Titre Un}\\label{sec:un}\n'))
  })

  it('retire et déplace des passages', () => {
    const { file, doc } = open(SOURCE)
    const [first, title, text, list, figure, last] = doc.children
    const { source } = writeTex(doc.copy(doc.content.cut(0, 0).append(nodes.doc.create(null, [first, title, last, list, text, figure]).content)), file)
    // Le commentaire suit l'élément qu'il précédait.
    expect(source).toContain('Fin \\textbf{grasse}. % note\n\n\\begin{itemize}\n\t\\item un\n\\end{itemize}\n\nTexte    mal')
    expect(source.endsWith('\\end{figure}\n\\end{document}\nAprès.\n')).toBe(true)
  })

  it('écrit les nouveaux éléments, leurs images et leurs extensions', () => {
    const { file, doc } = open(SOURCE)
    const other = { ...PIXEL, src: 'data:image/jpeg;base64,AAAA' }
    const figure = nodes.figure.create({ ...other, width: 40, id: 'x1' }, nodes.caption.create(null, schema.text('B')))
    const { source, images } = writeTex(doc.copy(doc.content.addToEnd(figure)), file)
    expect(images).toEqual([{ path: expect.stringMatching(/^images\/otex-[0-9a-f]{16}\.jpg$/), data: 'AAAA' }])
    expect(source).toContain('\\usepackage{graphicx}\n\\begin{document}')
    expect(source).toContain(
      `\\begin{figure}[htbp]\n  \\centering\n  \\includegraphics[width=0.4\\textwidth]{${images[0].path}}\n  \\caption{B}\\label{x1}\n\\end{figure}\n\\end{document}`,
    )
  })

  it('relit ce qu’il écrit', () => {
    const body = String.raw`
\section*{Un \emph{titre}}

Du \textbf{gras \emph{penché}}, $x^2$, \cite[p.~3]{lamport}, note\footnote{Une \textit{note}.}, \href{https://a.fr/b}{lien}\\
suite, \inconnu{a} --- l'été « ici ».

\begin{center}
Au centre
\end{center}

\begin{enumerate}
  \item Un
  \begin{itemize}
    \item Deux
  \end{itemize}
\end{enumerate}

\begin{quote}
Citation
\end{quote}

\begin{equation}\label{eq:a}
a = b
\end{equation}

\begin{align*}
a &= b \\ c &= d
\end{align*}

\begin{table}[htbp]
  \centering
  \caption{Prix}\label{tab:a}
  \begin{tabular}{|l|r|}
    \hline
    Nom & Prix \\
    \hline
    Pain & 1 \\
    \hline
  \end{tabular}
\end{table}

\begin{tabular}{p{3cm}p{6cm}}
a & b \\
\end{tabular}

\tableofcontents

\newpage

\begin{verbatim}
 a  b
\end{verbatim}
`
    const { doc, file } = open(`\\documentclass{article}\n\\begin{document}${body}\\end{document}\n`)
    // Des copies : plus rien ne peut être recopié du fichier.
    const copies = nodes.doc.create(doc.attrs, doc.children.map((node) => node.copy(node.content)))
    const { source } = writeTex(copies, file)
    const again = open(source)
    expect(again.doc.toString()).toBe(doc.toString())
    again.doc.forEach((node, _, index) => {
      if (node.type !== nodes.table_figure) expect(node.toJSON(), source).toEqual(doc.child(index).toJSON())
    })
    expect(source).toContain(String.raw`Du \textbf{gras \emph{penché}}, $x^2$, \cite[p.~3]{lamport}`)
  })

  it('refuse ce qu’un fichier .tex ne saurait pas garder', () => {
    const { tr } = EditorState.create({ doc: open(SOURCE).doc })
    expect(texRefusal(tr.insertText('a', 60).steps)).toBeNull()
    expect(texRefusal(tr.setDocAttribute('fontSize', 14).steps)).toContain('début du fichier')
    expect(texRefusal(tr.setDocAttribute('sources', []).steps)).toContain('début du fichier')
  })
})
