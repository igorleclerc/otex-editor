// Les extensions les plus courantes des fichiers .tex écrits ailleurs. Livrées avec l'application, elles
// évitent à la première ouverture d'un document d'attendre leur téléchargement pour dessiner ses schémas.
const TEXT = String.raw`Essai \textbf{gras \textit{gras italique}} \textit{italique} \textsc{Capitales} \textsf{sans} \texttt{code}
\footnote{Note} $\sum_{i}^{n} x^{x^{x}} \in \mathcal{A} \mathbf{x} \alpha \int \sqrt{x}$ {\tiny a}{\scriptsize a}{\footnotesize a}{\small a}{\large a}{\Large a}{\LARGE a}{\huge a}{\Huge a}`

const document = (options, name, preamble, body = '') => String.raw`\documentclass[${options}]{${name}}
${preamble}
\begin{document}
${TEXT}
${body}
\end{document}
`

const COMMON = String.raw`\usepackage[T1]{fontenc}
\usepackage[utf8]{inputenc}
\usepackage[french]{babel}
\usepackage{csquotes,lmodern,microtype}
\usepackage[margin=2.5cm]{geometry}
\usepackage{amsmath,amssymb,amsthm,mathtools,bm}
\usepackage{graphicx,xcolor,float,wrapfig,caption,subcaption,placeins,rotating,pdflscape}
\usepackage{array,booktabs,tabularx,longtable,multirow,multicol,makecell,colortbl,threeparttable}
\usepackage{setspace,parskip,indentfirst,titlesec,titletoc,tocloft,fancyhdr,lastpage,enumitem,appendix}
\usepackage{listings,verbatim,url,ragged2e,adjustbox,pdfpages,eurosym,textcomp,soul,ulem,xspace,etoolbox}
\usepackage{siunitx,lipsum,blindtext}`

const DRAWINGS = String.raw`\usepackage{tikz,pgfplots,pgfplotstable,pgfgantt}
\pgfplotsset{compat=1.18}
\usetikzlibrary{positioning,arrows,arrows.meta,shapes,shapes.geometric,shapes.misc,shapes.multipart,shapes.symbols,calc,fit,backgrounds,matrix,trees,mindmap,patterns,shadows,chains,automata,decorations.pathreplacing,decorations.pathmorphing,decorations.markings,intersections,angles,quotes,babel,er,through,spy}
\usepgfplotslibrary{fillbetween,groupplots,statistics,dateplot,polar}
\usepackage[most]{tcolorbox}`

const DRAWN = String.raw`$\mathbb{R} \mathfrak{g}$ \qty{3}{\kilo\gram}

\begin{tikzpicture}[node distance=1cm]
\node[draw, rounded corners, drop shadow] (a) {A};
\node[draw, ellipse, right=of a] (b) {B};
\draw[-{Stealth}] (a) -- node[above] {c} (b);
\end{tikzpicture}
\begin{tikzpicture}\begin{axis}[ybar, symbolic x coords={a,b}]\addplot coordinates {(a,1) (b,2)};\end{axis}\end{tikzpicture}
\begin{tcolorbox}[title=Essai]Essai\end{tcolorbox}`

const BIBLIOGRAPHY = String.raw`\begin{filecontents*}[overwrite]{essai.bib}
@book{a, author={Nom, Prénom}, title={Titre}, year={2024}, publisher={Éditeur}, address={Lieu}}
@article{b, author={Nom, Prénom and Autre, Prénom}, title={Titre}, journal={Revue}, year={2023}, volume={1}, pages={1--2}}
@online{c, author={Nom, Prénom}, title={Titre}, url={https://exemple.fr}, year={2022}, urldate={2024-01-01}}
\end{filecontents*}`

const biblatex = (style) => String.raw`\usepackage[style=${style},backend=bibtex,giveninits=true]{biblatex}
\addbibresource{essai.bib}
\usepackage[hidelinks]{hyperref}
\usepackage{bookmark,cleveref}`

const natbib = (style) => String.raw`\cite{a}, \cite{b}
\bibliographystyle{${style}}
\bibliography{essai}`

export const popularDocuments = [
  ...[
    ['11pt,a4paper', 'article', 'authoryear'],
    ['12pt,a4paper', 'report', 'numeric'],
    ['10pt,a4paper', 'book', 'alphabetic'],
    ['11pt,a4paper', 'article', 'ieee'],
    ['12pt,a4paper', 'article', 'verbose'],
  ].map(([options, name, style]) =>
    BIBLIOGRAPHY + '\n' + document(options, name, `${COMMON}\n${DRAWINGS}\n${biblatex(style)}`, `${DRAWN}\n\\cite{a}, \\cite{b}, \\cite{c}\n\\printbibliography`),
  ),
  ...['plain', 'plainnat', 'abbrvnat', 'unsrtnat', 'apalike', 'ieeetr'].map(
    (style) => BIBLIOGRAPHY + '\n' + document('11pt', 'article', '\\usepackage[english]{babel}\n\\usepackage[numbers]{natbib}', natbib(style)),
  ),
  document('11pt', 'article', '\\usepackage[ruled]{algorithm2e}', '\\begin{algorithm}Essai\\end{algorithm}'),
  document('11pt', 'article', '\\usepackage{algorithm,algpseudocode}', '\\begin{algorithm}\\begin{algorithmic}\\State Essai\\end{algorithmic}\\end{algorithm}'),
  document('11pt,a4paper', 'scrartcl', '\\usepackage[french]{babel}'),
  document('11pt,a4paper', 'scrreprt', '\\usepackage[french]{babel}'),
  document('11pt,a4paper', 'memoir', '\\usepackage[french]{babel}'),
  ...['XCharter', 'charter', 'mathptmx', 'newtxtext,newtxmath', 'mathpazo', 'palatino', 'helvet', 'libertine', 'libertinus', 'fourier', 'kpfonts', 'tgtermes', 'tgpagella', 'fontspec'].map((font) =>
    document('11pt', 'article', `\\usepackage[T1]{fontenc}\n\\usepackage{${font}}`),
  ),
]
