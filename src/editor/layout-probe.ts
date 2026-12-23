import type { Band, Bands, Slot } from './bands'
import { faceOf, px, type HeadingLayout, type ListLayout, type PageLayout, type TextSize } from './page-layout'
import { PX_PER_MM } from './typography'

/** Un morceau de texte lu dans un PDF, en points de PDF depuis le bas à gauche de la feuille. */
export interface PdfText {
  text: string
  x: number
  y: number
  width: number
  size: number
  font: string
}
export interface PdfPage {
  height: number
  texts: PdfText[]
}

/**
 * Un document d'essai, avec les réglages du fichier. LaTeX le met en page, et ses mots repères donnent
 * les distances réelles : aucune lecture des réglages ne dirait ce que font les paquets de l'auteur.
 */
export const probeLatex = (preamble: string): string => `${preamble}
\\nofiles
\\begin{document}
\\makeatletter
\\long\\def\\otexsay#1{\\hbox{\\normalfont\\ttfamily\\tiny#1}}
\\def\\otexsize#1#2{{\\normalfont#2\\relax\\xdef\\otexone{\\f@size}\\xdef\\otextwo{\\the\\baselineskip}}\\otexsay{OTEX:#1=\\otexone pt}\\otexsay{OTEX:#1line=\\otextwo}}
\\def\\otexlen#1#2{\\otexsay{OTEX:#1=\\the#2}}
\\def\\otexdef#1#2{\\@ifundefined{#2}{}{\\otexsay{OTEX:#1=\\csname#2\\endcsname}}}
\\def\\otexreg#1#2{\\@ifundefined{#2}{}{\\otexsay{OTEX:#1=\\expandafter\\the\\csname#2\\endcsname}}}
\\thispagestyle{empty}
\\begingroup\\normalfont\\normalsize\\skip9\\parskip
\\vbox to 0pt{\\parskip0pt\\parindent0pt\\baselineskip8pt\\lineskip0pt
\\otexlen{textwidth}\\textwidth\\otexlen{textheight}\\textheight\\otexlen{paperwidth}\\paperwidth\\otexlen{paperheight}\\paperheight
\\otexlen{club}\\clubpenalty\\otexlen{widow}\\widowpenalty\\otexlen{topskip}\\topskip\\otexlen{parskip}{\\skip9}\\otexlen{footins}{\\skip\\footins}\\otexlen{float}\\intextsep
\\otexlen{display}\\abovedisplayskip\\otexdef{headrule}{headrulewidth}\\otexreg{bibhang}{bibhang}\\otexreg{bibitemsep}{bibitemsep}
\\otexsize{normal}\\normalsize\\otexsize{small}\\small\\otexsize{footnote}\\footnotesize\\otexsize{script}\\scriptsize\\otexsize{large}\\large
\\otexsize{larger}\\Large\\otexsize{largest}\\LARGE\\otexsize{huge}\\huge\\otexsize{hugest}\\Huge
\\vss}\\endgroup
\\clearpage
OTEXA\\par OTEXB\\\\OTEXC\\par OTEXD\\par
\\@ifundefined{chapter}{}{\\chapter{OTEXHa}OTEXIa\\par\\clearpage}
OTEXG\\par\\section{OTEXHb}OTEXIb\\par\\subsection{OTEXHc}OTEXIc\\par\\subsubsection{OTEXHd}OTEXId\\par
\\clearpage
OTEXJ\\par
\\begin{itemize}\\item OTEXKa\\\\OTEXKx\\item OTEXKb\\begin{itemize}\\item OTEXKc\\\\OTEXKy\\end{itemize}\\end{itemize}OTEXL\\par
\\begin{enumerate}\\item OTEXMa\\\\OTEXMx\\item OTEXMb\\begin{enumerate}\\item OTEXMc\\\\OTEXMy\\end{enumerate}\\end{enumerate}OTEXN\\par
\\clearpage
OTEXO\\par
\\begin{table}[!h]\\hbox{OTEXPa}\\caption{OTEXPb}\\hbox{OTEXPc}\\hbox{OTEXPd}\\end{table}OTEXPe\\par
\\begin{table}[!h]\\caption{OTEXTa}\\hbox{OTEXTb}\\end{table}OTEXTc\\par
\\begin{figure}[!h]\\hbox{OTEXQa}\\caption{OTEXQb}\\end{figure}OTEXQc\\par
\\clearpage
OTEXR\\footnote{OTEXSa\\\\OTEXSb}\\footnote{OTEXSc}\\par
\\end{document}
`

const PX_PER_BP = (25.4 / 72) * PX_PER_MM
const round = (value: number) => Math.round(value * 1000) / 1000

interface Mark extends PdfText {
  page: number
  /** Ce qui précède le repère sur sa ligne : un numéro, une puce, le nom d'une légende. */
  lead: PdfText | null
}

const isBold = ({ font }: PdfText) => /bold|heavy|black|demi|\bbx|cmbx|sfbx/i.test(font)
const isItalic = ({ font }: PdfText) => /ital|obli|slant|cmti|cmsl|sfti/i.test(font)
const isSmallCaps = ({ font }: PdfText) => /caps|csc|[-.]sc\b/i.test(font)

/** Lit le document d'essai. Ce qui n'a pas pu être mesuré garde la valeur déduite des réglages. */
export function measureProbe(pages: PdfPage[], guess: PageLayout, hasChapters: boolean): PageLayout | null {
  const values = new Map<string, string>()
  for (const { text } of pages[0]?.texts ?? []) {
    const [, name, value, stretch, shrink] = /OTEX:(\w+)=(\S+)(?: plus (\S+))?(?: minus (\S+))?/.exec(text) ?? []
    if (name) values.set(name, value)
    if (stretch) values.set(`${name}+`, stretch)
    if (shrink) values.set(`${name}-`, shrink)
  }
  const length = (name: string) => {
    const value = Number.parseFloat(values.get(name) ?? '')
    return Number.isFinite(value) ? px(value) : null
  }
  const [textWidth, textHeight, height, topSkip] = [length('textwidth'), length('textheight'), length('paperheight'), length('topskip')]
  if (!textWidth || !textHeight || !height || topSkip === null) return null

  const lines = pages.map(({ height, texts }) =>
    texts.filter(({ text }) => text.trim()).map((item) => ({
      ...item,
      x: item.x * PX_PER_BP,
      y: (height - item.y) * PX_PER_BP,
      width: item.width * PX_PER_BP,
      size: item.size * PX_PER_BP,
    })),
  )
  const start = lines.slice(1).flat().find(({ text }) => text.includes('OTEXA'))
  if (!start) return null
  const bottom = start.y - topSkip + textHeight + 2

  const mark = (name: string): Mark | null => {
    const wanted = `OTEX${name}`.toLowerCase()
    for (let page = 1; page < lines.length; page++) {
      for (const item of lines[page]) {
        // L'en-tête peut répéter un titre.
        const at = item.text.toLowerCase().indexOf(wanted)
        if (at < 0 || item.y < start.y - 1 || item.y > bottom) continue
        const before = item.text.slice(0, at).trim()
        const lead = before
          ? { ...item, text: before }
          : (lines[page].findLast((other) => other !== item && Math.abs(other.y - item.y) < item.size * 0.6 && other.x < item.x) ?? null)
        return { ...item, page, lead }
      }
    }
    return null
  }
  const apart = (from: string, to: string) => {
    const [first, second] = [mark(from), mark(to)]
    return first && second && first.page === second.page ? round(second.y - first.y) : null
  }

  const steps: TextSize[] = ['normal', 'small', 'footnote', 'script', 'large', 'larger', 'largest', 'huge', 'hugest'].flatMap((name) => {
    const [size, line] = [length(name), length(`${name}line`)]
    return size && line ? [{ size, line }] : []
  })
  const lineOf = (size: number) => {
    const near = steps.reduce((best, step) => (Math.abs(step.size - size) < Math.abs(best.size - size) ? step : best), steps[0] ?? guess.text)
    return round((near.line / near.size) * size)
  }

  const left = mark('C')?.x ?? start.x
  const text = { size: round(start.size), line: apart('B', 'C') ?? guess.text.line }
  const paragraph = apart('A', 'B')
  const parSkip = paragraph === null ? guess.parSkip : Math.max(0, round(paragraph - text.line))

  const heading = (title: string, follower: string, before: number | null, own: HeadingLayout): HeadingLayout => {
    const found = mark(title)
    if (!found) return own
    const lead = found.lead
    const after = apart(title, follower)
    // Un titre dans la ligne du texte, comme `\paragraph`, ne se mesure pas ainsi.
    if (after === null || after < 1) return own
    return {
      size: round(found.size),
      line: lineOf(found.size),
      before: before ?? own.before,
      after,
      bold: isBold(found),
      italic: isItalic(found),
      smallCaps: isSmallCaps(found),
      gap: lead && lead.width < found.x - lead.x ? round(found.x - lead.x - lead.width) : round(found.size),
      number: null,
    }
  }
  const chapter = (own: HeadingLayout): HeadingLayout => {
    const title = mark('Ha')
    if (!title) return own
    const top = start.y - topSkip
    const number = lines[title.page].findLast((item) => item.y < title.y - title.size * 0.6 && item.y > top && /\d/.test(item.text))
    const measured = heading('Ha', 'Ia', round((number ?? title).y - top), own)
    return { ...measured, number: number ? { size: round(number.size), drop: round(title.y - number.y) } : null }
  }
  const sections = [heading('Hb', 'Ib', apart('G', 'Hb'), guess.headings[hasChapters ? 1 : 0]), heading('Hc', 'Ic', apart('Ib', 'Hc'), guess.headings[hasChapters ? 2 : 1])] as const
  const headings: PageLayout['headings'] = hasChapters
    ? [chapter(guess.headings[0]), ...sections]
    : [...sections, heading('Hd', 'Id', apart('Ic', 'Hd'), guess.headings[2])]

  const list = (before: string, name: string, after: string, own: ListLayout): ListLayout => {
    const indents = ['x', 'y'].map((line, level) => {
      const x = mark(`${name}${line}`)?.x
      const from = level ? mark(`${name}x`)?.x : left
      return x && from !== undefined && x > from ? round(x - from) : own.indents[level]
    })
    return {
      markers: own.markers && ['a', 'c'].map((item, level) => mark(`${name}${item}`)?.lead?.text.trim().slice(0, 3) || own.markers![level]),
      indents,
      before: apart(before, `${name}a`) ?? own.before,
      between: apart(`${name}x`, `${name}b`) ?? own.between,
      after: apart(`${name}y`, after) ?? own.after,
    }
  }

  const floatLine = apart('Pc', 'Pd') ?? guess.float.line
  const label = mark('Pb')
  const figureLabel = mark('Qb')
  const nameOf = (found: Mark | null, own: string) => {
    const name = /^(.*?)\s*\d/.exec(found?.lead?.text.trim() ?? '')?.[1]
    return name ? (name.length > 1 && name === name.toUpperCase() ? name[0] + name.slice(1).toLowerCase() : name) : own
  }
  const captionSize = label?.size ?? guess.caption.size
  const captionEnd = /\d\s*(\D*)$/.exec(label?.lead?.text.trimEnd() ?? '')?.[1]
  const caption: PageLayout['caption'] = {
    size: round(captionSize),
    line: round((lineOf(captionSize) * floatLine) / text.line),
    figure: nameOf(figureLabel, guess.caption.figure),
    table: nameOf(label, guess.caption.table),
    end: captionEnd === undefined ? guess.caption.end : `${/[–—-]/.test(captionEnd) ? ' ' : ''}${captionEnd.trim()} `,
    bold: !!label?.lead && isBold(label.lead),
    smallCaps: !!label?.lead && (isSmallCaps(label.lead) || /^[A-ZÀ-Ý]{3,}/.test(label.lead.text.trim())),
    above: apart('Pa', 'Pb') ?? guess.caption.above,
    below: apart('Pb', 'Pc') ?? guess.caption.below,
    first: { before: apart('Pe', 'Ta') ?? guess.caption.first.before, below: apart('Ta', 'Tb') ?? guess.caption.first.below },
  }

  const firstNote = mark('Sa')
  const noteSize = firstNote?.size ?? guess.note.size
  const noteStart = firstNote && /^\D{0,1}\d/.test(firstNote.text.trim()) ? firstNote : firstNote?.lead
  const secondNote = mark('Sb')
  const note: PageLayout['note'] = {
    size: round(noteSize),
    line: apart('Sa', 'Sb') ?? guess.note.line,
    indent: noteStart && secondNote ? Math.max(0, round(noteStart.x - secondNote.x)) : guess.note.indent,
    gap: length('footins') ?? guess.note.gap,
    shrink: length('footins-') ?? 0,
    isRaised: noteStart ? !/^\d+\s*\./.test(noteStart.text.trim()) : guess.note.isRaised,
  }

  return {
    ...guess,
    width: length('paperwidth') ?? guess.width,
    height,
    left: round(left),
    firstLine: round(start.y),
    textWidth,
    textHeight,
    topSkip,
    face: faceOf(start.font),
    text,
    parSkip,
    parStretch: length('parskip+') ?? 0,
    club: Number(values.get('club') ?? guess.club),
    widow: Number(values.get('widow') ?? guess.widow),
    indent: Math.max(0, round((mark('B')?.x ?? left) - left)),
    firstIndent: Math.max(0, round((mark('Ib')?.x ?? left) - left)),
    headings,
    bullets: list('J', 'K', 'L', guess.bullets),
    numbers: list('L', 'M', 'N', guess.numbers),
    caption,
    float: {
      line: floatLine,
      before: length('float') ?? guess.float.before,
      after: apart('Qb', 'Qc') ?? guess.float.after,
      shrink: length('float-') ?? 0,
    },
    note,
    bands: readBands(lines, start.y - text.size * 1.2, bottom, { left, textWidth, height }) ?? guess.bands,
    equation: length('display') ?? guess.equation,
    references: { indent: length('bibhang') ?? guess.references.indent, between: length('bibitemsep') ?? guess.references.between },
    isMeasured: true,
  }

  /** L'en-tête et le pied d'une page ordinaire du document d'essai. */
  function readBands(pages: PdfText[][], top: number, bottom: number, sheet: { left: number; textWidth: number; height: number }): PageLayout['bands'] | null {
    const page = mark('J')?.page
    if (page === undefined) return null
    const isFixed = ({ text, y }: PdfText) => pages.slice(1).filter((other) => other.some((item) => item.text === text && Math.abs(item.y - y) < 1)).length > 2
    const read = (items: PdfText[]): { band: Band; y: number | null; size: number } => {
      const slots: PdfText[][] = [[], [], []]
      // Une seule ligne : les autres n'ont pas leur place à l'écran.
      const y = items[0]?.y ?? null
      for (const item of items.filter((other) => Math.abs(other.y - y!) < 2)) {
        const middle = (item.x + item.width / 2 - sheet.left) / sheet.textWidth
        slots[middle < 0.36 ? 0 : middle > 0.64 ? 2 : 1].push(item)
      }
      const band = slots.map((parts): Slot => {
        if (!parts.length) return { show: 'none' }
        const written = parts.map(({ text }) => text.trim()).join(' ')
        if (/otexh/i.test(written)) return { show: 'chapter' }
        if (written === String(page + 1)) return { show: 'page' }
        if (new RegExp(`^(page )?${page + 1} ?(/|sur|of) ?(\\d+|\\?+)$`, 'i').test(written)) return { show: 'pages' }
        return parts.every(isFixed) ? { show: 'text', text: written } : { show: 'none' }
      }) as Band
      return { band, y, size: items[0]?.size ?? guess.text.size }
    }
    const header = read(pages[page].filter(({ y }) => y < top))
    const footer = read(pages[page].filter(({ y }) => y > bottom))
    const content: Bands = { header: header.band, footer: footer.band, rule: Number.parseFloat(values.get('headrule') ?? '') > 0 && header.y !== null }
    return {
      content,
      size: round(footer.y === null ? header.size : footer.size),
      header: round(header.y ?? guess.bands.header),
      footer: round(footer.y === null ? guess.bands.footer : sheet.height - footer.y),
    }
  }
}
