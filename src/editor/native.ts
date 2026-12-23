import type { Node } from 'prosemirror-model'
import type { Language } from '../i18n/translate'
import { bandPlaces, isEmptyBand, type Band, type Bands, type Slot } from './bands'
import { IMAGE_SOURCE, type Picture } from './image'
import { BABEL, escapeLatex, fontCommand, fontOptions, titlePageToLatex, usedFonts } from './latex'
import { documentTitle } from './outline'
import { schema } from './schema'
import { sheetOf } from './sheet'
import type { CitationStyle, Source } from './sources'
import type { TitlePage } from './title-page'
import { lineHeightOf, PX_PER_PT } from './typography'

/**
 * Les fichiers `.tex` créés par OTex. Leur préambule est écrit d'après les réglages du document, gardés dans
 * un commentaire : l'application les retrouve, et les autres éditeurs LaTeX lisent un fichier ordinaire.
 * Si quelqu'un modifie ce préambule, l'empreinte ne correspond plus : c'est alors un `.tex` comme un autre.
 */
export interface Native {
  /** Les commandes que l'auteur a ajoutées lui-même après nos réglages. */
  extra: string
}

const INTRODUCTION = `% !TeX program = xelatex
% Document écrit avec OTex Editor. Ses réglages se changent dans l'application.
% Vos propres commandes vont après « fin des réglages d'OTex ».
`
const END = "% fin des réglages d'OTex\n"
export const TITLE_COMMAND = '\\pagedegarde'
const PICTURE = 'image:'

/** Deux textes différents n'ont pas la même empreinte, sauf hasard. */
export function fingerprint(text: string): string {
  let [low, high] = [0x811c9dc5, 0x1000193]
  for (let index = 0; index < text.length; index++) {
    low = Math.imul(low ^ text.charCodeAt(index), 0x01000193)
    high = Math.imul(high ^ text.charCodeAt(index), 0x5bd1e995)
  }
  return [low, high].map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('')
}

type PathOf = (src: string) => string

/** Une image est un fichier à part : le JSON n'en garde que le chemin. */
const toJson = (value: unknown, pathOf: PathOf) =>
  JSON.stringify(value, (name, item) => (name === 'src' && IMAGE_SOURCE.test(item) ? `${PICTURE}${pathOf(item)}` : item))

function fromJson(json: string, pictures: ReadonlyMap<string, Picture>) {
  return JSON.parse(json, (name, item) => {
    if (name !== 'src' || typeof item !== 'string' || !item.startsWith(PICTURE)) return item
    const picture = pictures.get(item.slice(PICTURE.length))
    if (!picture) throw new Error('Image absente')
    return picture.src
  })
}

/** Précède un élément que son LaTeX ne suffit pas à décrire, comme la largeur exacte des colonnes d'un tableau. */
export const describeBlock = (node: Node, latex: string, pathOf: PathOf) =>
  `% otex:${fingerprint(latex)}:${latex.length} ${toJson(node, pathOf)}\n${latex}`

/** L'élément décrit par le commentaire qui commence à `start`, si le LaTeX qui suit n'a pas changé depuis. */
export function readDescribed(source: string, start: number, pictures: ReadonlyMap<string, Picture>): { node: Node; end: number } | null {
  const lineEnd = source.indexOf('\n', start)
  const [, print, length, json] = /^% otex:(\w+):(\d+) (\{.*)$/.exec(source.slice(start, lineEnd < 0 ? start : lineEnd)) ?? []
  if (!json) return null
  const end = lineEnd + 1 + Number(length)
  if (fingerprint(source.slice(lineEnd + 1, end)) !== print) return null
  try {
    const node = schema.nodeFromJSON(fromJson(json, pictures))
    node.check()
    return schema.nodes.doc.contentMatch.matchType(node.type) ? { node, end } : null
  } catch {
    return null
  }
}

/** Le style biblatex le plus proche, parmi ceux que toute installation de LaTeX contient. */
const isNumeric = (style: CitationStyle) => style === 'ieee' || style === 'iso690-numeric'
export const citeCommand = (style: CitationStyle) => (isNumeric(style) ? 'cite' : 'parencite')

function needsBiblatex(doc: Node): boolean {
  let needs = doc.attrs.sources.length > 0
  doc.descendants(({ type }) => {
    needs ||= type === schema.nodes.citation || type === schema.nodes.bibliography
    return !needs
  })
  return needs
}

function pageStyle(doc: Node, { header, footer, rule }: Bands): string {
  if (isEmptyBand(header) && isEmptyBand(footer)) return '\\pagestyle{empty}'
  const content = ({ show, text = '' }: Slot) =>
    ({
      none: '',
      title: escapeLatex(documentTitle(doc) ?? ''),
      chapter: '\\leftmark',
      page: '\\thepage',
      pages: `Page~\\thepage{} ${doc.attrs.language === 'fr' ? 'sur' : 'of'}~\\pageref{LastPage}`,
      text: escapeLatex(text),
    })[show]
  const place = (command: string, band: Band) =>
    band.flatMap((slot, index) => (content(slot) ? [`\\${command}[${'LCR'[index]}]{${content(slot)}}\n`] : [])).join('')
  return `\\usepackage{fancyhdr,lastpage}
\\pagestyle{fancy}
\\fancyhf{}
\\renewcommand{\\chaptermark}[1]{\\markboth{#1}{}}
\\renewcommand{\\headrulewidth}{${rule ? '0.4pt' : '0pt'}}
${place('fancyhead', header)}${place('fancyfoot', footer)}`.trimEnd()
}

/** Le début du fichier, jusqu'à `\begin{document}` et la page de garde. */
export function nativeHeader(doc: Node, extra: string, bibliography: string, pathOf: PathOf): string {
  const { sources, ...settings } = doc.attrs
  const { language, font, fontSize, lineSpacing, bands, citationStyle, titlePage } = settings
  const sheet = sheetOf(doc.attrs)
  const { width, height, margin } = sheet.mm
  const places = bandPlaces(sheet)
  const pt = (pixels: number) => `${Number((pixels / PX_PER_PT).toFixed(1))}pt`
  const classSize = [10, 11, 12].includes(fontSize) ? fontSize : 12
  const { title = '', author = '' } = (titlePage as TitlePage | null)?.fields ?? {}
  const preamble = `\\documentclass[${classSize}pt,openany]{report}
\\usepackage[paperwidth=${width}mm,paperheight=${height}mm,margin=${margin}mm,headheight=15pt,headsep=${pt(places.header)},footskip=${pt(places.footer)}]{geometry}
\\usepackage{amsmath,amssymb}
\\usepackage[no-math]{fontspec}
\\usepackage[${BABEL[language as Language]}]{babel}
\\usepackage{csquotes,xcolor,graphicx,array,caption,setspace,titlesec}
\\usepackage[normalem]{ulem}
\\setmainfont${fontOptions(font)}
${usedFonts(doc)
  .map((used) => `\\newfontfamily${fontCommand(used)}${fontOptions(used)}\n`)
  .join('')}${classSize === fontSize ? '' : `\\AtBeginDocument{\\fontsize{${fontSize}}{${Number((fontSize * 1.2).toFixed(1))}}\\selectfont}\n`}\\setstretch{${Number((lineHeightOf(lineSpacing) / 1.2).toFixed(3))}}
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{9pt}
\\titleclass{\\chapter}{straight}
\\titleformat{\\chapter}[display]{\\bfseries\\Large\\raggedright}{\\normalfont\\small\\MakeUppercase{\\chaptertitlename\\ \\thechapter}}{0pt}{}
\\titlespacing*{\\chapter}{0pt}{20pt}{9pt}
\\captionsetup{labelsep=endash}
\\makeatletter
\\renewcommand{\\tableofcontents}{\\@starttoc{toc}}
\\renewcommand{\\listoffigures}{\\@starttoc{lof}}
\\renewcommand{\\listoftables}{\\@starttoc{lot}}
\\makeatother
\\providecommand{\\differentialD}{\\mathrm{d}}
\\providecommand{\\exponentialE}{\\mathrm{e}}
\\providecommand{\\imaginaryI}{\\mathrm{i}}
\\providecommand{\\imaginaryJ}{\\mathrm{j}}
\\providecommand{\\doubleprime}{\\prime\\prime}
\\providecommand{\\degree}{{}^\\circ}
${pageStyle(doc, bands)}
${needsBiblatex(doc) ? `\\usepackage[style=${isNumeric(citationStyle) ? 'numeric' : 'authoryear'}]{biblatex}\n` : ''}${(sources as Source[]).length ? `\\addbibresource{${bibliography}}\n` : ''}\\usepackage[hidelinks]{hyperref}
\\hypersetup{pdftitle={${escapeLatex(title)}},pdfauthor={${escapeLatex(author)}}}
${titlePage ? `\\newsavebox{\\otexformula}\n\\newcommand{${TITLE_COMMAND}}{${titlePageToLatex(titlePage, language, sheet, pathOf)}}\n` : ''}${END}`
  return `${INTRODUCTION}% otex:${fingerprint(preamble)} ${toJson(settings, pathOf)}
${preamble}${extra}\\begin{document}${titlePage ? `\n${TITLE_COMMAND}` : ''}`
}

/** Les réglages d'un fichier créé par OTex, ou `null` si son préambule n'est plus celui qu'OTex a écrit. */
export function readNative(source: string, pictures: ReadonlyMap<string, Picture>): (Native & { settings: Record<string, unknown> }) | null {
  const line = /^% otex:([0-9a-f]+) (\{.*)\n/m.exec(source)
  if (!line || source.slice(0, line.index) !== INTRODUCTION) return null
  const start = line.index + line[0].length
  const end = source.indexOf(END, start) + END.length
  const begin = source.indexOf('\\begin{document}', end)
  if (end < start || begin < 0 || fingerprint(source.slice(start, end)) !== line[1]) return null
  try {
    const settings = fromJson(line[2], pictures)
    // Un nom ou une valeur inconnus viennent d'une autre version, ou d'une modification à la main.
    if (Object.keys(settings).some((name) => !(name in schema.nodes.doc.spec.attrs!))) return null
    schema.nodes.doc.create(settings, schema.nodes.paragraph.create()).check()
    if (!settings.hasChapters) return null
    return { settings, extra: source.slice(end, begin) }
  } catch {
    return null
  }
}

/** Vrai si le document cite d'autres fichiers de son dossier, qu'OTex n'a pas créés. */
export const usesFiles = (text: string) => /\\(input|include|includegraphics|includepdf|addplot.*(file|table)|pgfplotstableread|lstinputlisting|usepackage\{\.)/.test(text)
