import { t } from '../i18n/index.svelte'
import type { Language } from '../i18n/translate'
import type { Mark, Node } from 'prosemirror-model'
import {
  BAND_SCALE,
  bandPlaces,
  fitTitle,
  isEmptyBand,
  RULE_DROP,
  slotShare,
  type Band,
  type Bands,
  type Slot,
} from './bands'
import { describe, MISSING_TARGET, numberOf, targetsById, withWord, type Targets } from './targets'
import { columnWidth, figureSize, IMAGE_SOURCE } from './image'
import { documentTitle, isContentsTitle, outlineText, type ListKind } from './outline'
import { citationId, labelWidth, MISSING, NO_REFERENCES, URL_BREAKS, type References, type Span } from './references'
import type { EquationAlign, SideAlign } from './schema'
import { sheetOf, type Sheet } from './sheet'
import { columnShares, isLongTable } from './table-layout'
import { composeTitlePage, isCentered, LABEL_WIDTH, LINE_HEIGHT, titleScale, type Item, type TitlePage } from './title-page'
import { FONTS, lineHeightOf, NOTE_SCALE, PX_PER_PT, type FontId } from './typography'

const pt = (value: number) => `${Number(value.toFixed(2))}pt`
/** Des pixels de page aux points de LaTeX. */
const px = (value: number) => pt(value / PX_PER_PT)

/** La commande qui choisit une police du document. */
export const fontCommand = (font: FontId) => `\\otex${font.replace(/-/g, '')}`

const SPECIALS: Record<string, string> = {
  '\\': '\\textbackslash{}',
  '{': '\\{',
  '}': '\\}',
  $: '\\$',
  '&': '\\&',
  '#': '\\#',
  '%': '\\%',
  _: '\\_',
  '^': '\\textasciicircum{}',
  '~': '\\textasciitilde{}',
  '`': '\\textasciigrave{}',
  '"': '\\textquotedbl{}',
  '\u00a0': '~',
  '\u202f': '\\,',
  '\u00ad': '\\-',
}

/** Protège le texte de l'utilisateur : rien de ce qu'il tape ne doit être lu comme une commande. */
export function escapeLatex(text: string): string {
  return (
    text
      .replace(/[\p{Cc}\u200b\ufeff]/gu, ' ')
      .replace(/[\\{}$&#%_^~`"\u00a0\u202f\u00ad]/g, (character) => SPECIALS[character])
      // LaTeX transformerait « -- », « << », « ,, » ou « '' » en un seul signe.
      .replace(/([-<>,'])(?=\1)/g, '$1{}')
  )
}

/** Le bleu des liens, le même qu'à l'écran. */
const LINK_COLOR = '1A5BBE'

const MARKS: Record<string, (text: string, mark: Mark, lineHeight: number) => string> = {
  strong: (text) => `\\textbf{${text}}`,
  em: (text) => `\\textit{${text}}`,
  underline: (text) => `\\uline{${text}}`,
  superscript: (text) => `\\textsuperscript{${text}}`,
  subscript: (text) => `\\textsubscript{${text}}`,
  small_caps: (text) => `\\textsc{${text}}`,
  link: (text, mark) => `\\href{${linkTarget(mark.attrs.href)}}{\\textcolor[HTML]{${LINK_COLOR}}{${text}}}`,
  font_family: (text, mark) => `{${fontCommand(mark.attrs.font)} ${text}}`,
  // `\strut` donne à la ligne la hauteur de ce texte, même s'il est seul de sa taille.
  font_size: (text, mark, lineHeight) => `{${fontSize(mark.attrs.size, lineHeight)}\\strut ${text}}`,
}

/**
 * Le soulignement doit entourer directement le texte : LaTeX ne coupe pas une ligne soulignée dans un groupe.
 * Un lien entoure tout le reste : LaTeX ne sait pas le souligner.
 */
const innermostFirst = (marks: readonly Mark[]) => {
  const rank = (mark: Mark) => ({ underline: 0, link: 2 })[mark.type.name as string] ?? 1
  return marks.toSorted((a, b) => rank(a) - rank(b))
}

const fontSize = (size: number, lineHeight: number) =>
  `\\fontsize{${Number(size.toFixed(2))}}{${Number((size * lineHeight).toFixed(2))}}\\selectfont`

/** Un document prêt à compiler : le texte LaTeX et les images qu'il cite. */
export interface LatexDocument {
  source: string
  images: LatexImage[]
}

export interface LatexImage {
  name: string
  /** Contenu du fichier, en base64. */
  data: string
}

/** Espace entre le texte d'une cellule et ses bords gauche et droit, en pixels de page. */
const CELL_PADDING = 8
/** Retrait des lignes d'une référence après la première. */
const HANGING_INDENT = 32

// LaTeX n'ajoute l'espace entre paragraphes qu'après une figure, pas avant.
/** L'adresse d'un lien ne garde que des caractères sûrs pour LaTeX. */
export const linkTarget = (url: string) =>
  url.replace(/[^!-~]|[\\{}^~`"$]/gu, encodeURIComponent).replace(/[%#&_~]/g, '\\$&')

/** Un texte mis en forme par le style de citation. */
const spansToLatex = (spans: Span[]) =>
  spans
    .map(({ text, bold, italic, small_caps, superscript, url }) => {
      let result = url ? text.split(URL_BREAKS).map(escapeLatex).join('\\allowbreak{}') : escapeLatex(text)
      if (small_caps) result = `\\textsc{${result}}`
      if (italic) result = `\\textit{${result}}`
      if (bold) result = `\\textbf{${result}}`
      if (superscript) result = `\\textsuperscript{${result}}`
      return url && /^https?:/.test(url) ? `\\href{${linkTarget(url)}}{${result}}` : result
    })
    .join('')

/** Extension du fichier où LaTeX note les lignes de chaque table. */
const LIST_FILES: Record<ListKind, string> = { headings: 'toc', figures: 'lof', tables: 'lot' }

/** Les fichiers à écrire à la fin de la compilation, pour les tables de la passe suivante. */
function listFiles(doc: Node): string {
  const kinds = new Set<ListKind>()
  doc.forEach((node) => {
    if (node.type.name === 'contents') kinds.add(node.attrs.kind)
  })
  return [...kinds].map((kind) => `\\otexlistfile{${LIST_FILES[kind]}}`).join('\n')
}

const float = (content: string) => `\\vspace{\\parskip}\n\\begin{figure}[H]\n${content}\n\\end{figure}`

class LatexWriter {
  readonly #lineHeight: number
  /** Une image employée plusieurs fois n'est écrite qu'une fois. */
  readonly #images = new Map<string, LatexImage>()
  readonly #references: References
  readonly #targets: Targets
  readonly #sheet: Sheet
  /** Raccourcit un titre de chapitre pour l'en-tête, si l'en-tête ou le pied de page le montre. */
  readonly #shorten: ((title: string) => string) | null
  /** Le nom de chaque image, si l'appelant le choisit. */
  readonly #pathOf?: (src: string) => string

  constructor(
    lineHeight: number,
    references: References,
    targets: Targets,
    sheet: Sheet,
    shorten: ((title: string) => string) | null,
    pathOf?: (src: string) => string,
  ) {
    this.#pathOf = pathOf
    this.#sheet = sheet
    this.#shorten = shorten
    this.#lineHeight = lineHeight
    this.#references = references
    this.#targets = targets
  }

  get images() {
    return [...this.#images.values()]
  }

  #imageName(src: string): string {
    if (this.#pathOf) return this.#pathOf(src)
    let image = this.#images.get(src)
    if (!image) {
      const [, type, data] = IMAGE_SOURCE.exec(src)!
      image = { name: `image-${this.#images.size + 1}.${type === 'png' ? 'png' : 'jpg'}`, data }
      this.#images.set(src, image)
    }
    return image.name
  }

  /** Une page entière, sans numéro. Chaque ligne a la hauteur qu'elle a à l'écran. */
  titlePage(page: TitlePage, language: Language): string {
    const centered = isCentered(page)
    const { margin, textWidth, mm } = this.#sheet
    const scale = titleScale(this.#sheet)
    const edge = `${mm.margin}mm`
    const share = (percent: number) => px((textWidth * percent) / 100)
    const scaled = (value: number) => px(value * scale)
    const textSize = (size: number) => fontSize(size * scale, LINE_HEIGHT)
    const side = (content: string) => `\\hbox to\\textwidth{${centered ? '\\hfil' : ''}${content}\\hfil}`
    const accent = `\\color[HTML]{${page.color}}`
    const drawAll = (items: Item[]): string => items.map((item) => `\\nointerlineskip${draw(item)}`).join('\n')
    const draw = (item: Item): string => {
      switch (item.type) {
        case 'band': {
          const box = '\\otexformula'
          const background = `\\rlap{\\hskip-${edge}${accent}\\vrule width\\paperwidth height\\ht${box} depth\\dp${box}}`
          return `\\vskip-${edge}\\setbox${box}\\vbox{${drawAll(item.items)}}\\hbox{${background}\\box${box}}`
        }
        case 'strip':
          return `\\hbox{\\smash{\\rlap{\\hskip-${edge}${accent}\\vrule width${scaled(item.width)} height${edge} depth\\dimexpr\\paperheight-${edge}\\relax}}}`
        case 'row': {
          const cell = (width: number, text: string) =>
            `\\vtop{\\hsize${share(width)}\\raggedright${textSize(item.size)}{}\\strut ${text}\\strut\\par}`
          return `\\hbox{${cell(LABEL_WIDTH, `\\textbf{${escapeLatex(item.label)}}`)}${cell(100 - LABEL_WIDTH, escapeLatex(item.value))}}`
        }
        case 'space':
          return `\\vskip${scaled(item.height)}`
        case 'fill':
          return `\\vskip0pt plus${item.share}fil`
        case 'rule':
          return side(`{${accent}\\vrule width${share(item.width)} height${scaled(item.thickness)}}`)
        case 'logos': {
          const logos = item.logos.map(
            ({ src, width, height }) =>
              `\\raisebox{-0.5\\height}{\\includegraphics[width=${scaled(width)},height=${scaled(height)}]{${this.#imageName(src)}}}`,
          )
          const half = scaled(item.height / 2)
          const strut = `\\vrule width0pt height${half} depth${half}`
          return logos.length > 1 ? `\\hbox to\\textwidth{${strut}${logos.join('\\hfil')}}` : side(`${strut}${logos[0]}`)
        }
        case 'text': {
          const style = `${item.bold ? '\\bfseries' : ''}${item.italic ? '\\itshape' : ''}`
          const align = item.justify ? '' : centered ? '\\centering' : '\\raggedright'
          const ink = item.ink ? `\\leavevmode${item.ink === 'white' ? '\\color{white}' : accent}` : ''
          return `{${align}${textSize(item.size)}${style}{}${ink}\\strut ${escapeLatex(item.text)}\\strut\\par}`
        }
      }
    }
    // `\kern0pt` : une dernière ligne qui descend sous le cadre repousserait toute la page à la suivante.
    return `\\thispagestyle{empty}\\vbox to\\textheight{\\parskip0pt\\hyphenpenalty10000\n${drawAll(composeTitlePage(page, margin / scale, language))}\\kern0pt}\\newpage`
  }

  #citation({ attrs: { items } }: Node): Span[] {
    return this.#references.citations.get(citationId(items)) ?? MISSING
  }

  /** Le numéro vient de LaTeX : il est juste même si l'écran s'est trompé de page. */
  #crossReference({ attrs: { target: id, form } }: Node): string {
    const target = this.#targets.get(id)
    const shown = describe(target, form)
    if (!shown) return escapeLatex(t(MISSING_TARGET))
    if (shown.shows === 'title') return this.#plain(shown.title)
    const number = shown.shows === 'page' ? `\\pageref*{${id}}` : target!.kind === 'equation' ? `(\\ref*{${id}})` : `\\ref*{${id}}`
    return `${shown.word && `${escapeLatex(shown.word)}~`}${number}`
  }

  /** Le nom que cherchent les renvois. Un élément sans numéro a besoin de sa propre ancre. */
  #label({ attrs: { id, numbered } }: Node): string {
    if (!id) return ''
    return `${numbered ? '' : '\\phantomsection'}\\label{${id}}`
  }

  #inline(node: Node, lineBreak: string): string {
    let result = ''
    node.forEach((child) => {
      if (child.type.name === 'hard_break') result += lineBreak
      // La mise en forme de la phrase s'arrête à l'appel : une note a la sienne.
      else if (child.type.name === 'footnote') result += `\\footnote{${this.#inline(child, '\\leavevmode\\\\{}')}}`
      else {
        const text = innermostFirst(child.marks).reduce(
          (text, mark) => MARKS[mark.type.name](text, mark, this.#lineHeight),
          child.isText
            ? escapeLatex(child.text!)
            : child.type.name === 'citation'
              ? spansToLatex(this.#citation(child))
              : child.type.name === 'cross_reference'
                ? this.#crossReference(child)
                : child.type.name === 'latex_inline'
                  ? child.attrs.latex
                  : `$${child.attrs.latex}$`,
        )
        // Le lien entoure la mise en forme : LaTeX ne sait pas souligner un lien.
        const isLink = child.type.name === 'cross_reference' && describe(this.#targets.get(child.attrs.target), child.attrs.form)
        result += isLink ? `\\hyperref[${child.attrs.target}]{${text}}` : text
      }
    })
    return result
  }

  /** Le texte sans mise en forme, pour les listes automatiques. Les signets du PDF n'acceptent pas d'équation. */
  #plain(node: Node): string {
    return node.children
      .map((child) => {
        if (child.isText) return escapeLatex(child.text!)
        if (child.type.name === 'footnote') return ''
        if (child.type.name === 'citation') return escapeLatex(this.#citation(child).map(({ text }) => text).join(''))
        if (child.type.name === 'cross_reference') {
          const target = this.#targets.get(child.attrs.target)
          const shown = describe(target, child.attrs.form)
          if (!shown) return escapeLatex(t(MISSING_TARGET))
          if (shown.shows === 'number') return escapeLatex(withWord(shown.word, numberOf(target!)))
          // Un titre qui en cite un autre pourrait se citer lui-même sans fin.
          return shown.shows === 'title' ? '…' : `page~\\texorpdfstring{\\pageref*{${child.attrs.target}}}{…}`
        }
        if (child.type.name === 'latex_inline') return ''
        const latex = child.attrs.latex
        return latex ? `\\texorpdfstring{$${latex}$}{${escapeLatex(latex)}}` : ' '
      })
      .join('')
  }

  #equation(node: Node): string {
    const { latex, align, numbered } = node.attrs
    const fill = { left: '0pt', center: '\\dimexpr\\otexroom\\relax plus 1fil minus \\dimexpr\\otexroom' }[align as EquationAlign]
    return `\\otexequation{${fill}}{${numbered ? `\\hskip${px(12)}\\refstepcounter{equation}(\\theequation)` : ''}${this.#label(node)}}{${latex}}`
  }

  /** Une référence reste entière sur sa page. */
  #bibliography(): string {
    const { list, hanging } = this.#references
    const width = labelWidth(list)
    const indent = width ? `${width}em` : hanging ? px(HANGING_INDENT) : '0pt'
    return list
      .map(({ label, text }) => `{\\hangindent${indent}\\hangafter1\\interlinepenalty10000{}${width ? `\\makebox[${indent}][l]{${spansToLatex(label)}}` : ''}${spansToLatex(text)}\\par}`)
      .join('\n')
  }

  #paragraph(node: Node): string {
    // Une ligne vide à l'écran doit garder sa hauteur dans le PDF.
    if (node.childCount === 0) return '\\mbox{}\\par'
    // `{}` évite que LaTeX prenne pour une option un « [ » ou un « * » au début de la ligne suivante.
    const text = this.#inline(node, '\\leavevmode\\\\{}')
    const align = { left: '\\raggedright ', center: '\\centering ', justify: '' }[node.attrs.align as string]
    const size = this.#commonSize(node)
    const setup = `${align}${size ? `${fontSize(size, this.#lineHeight)} ` : ''}`
    return setup ? `{${setup}{}${text}\\par}` : `{}${text}\\par`
  }

  /** La taille du paragraphe, si tout son texte a la même : elle règle alors aussi l'interligne. */
  #commonSize(node: Node): number | null {
    const sizes = new Set<number | null>()
    node.forEach((child) => {
      if (child.isText) sizes.add(child.marks.find((mark) => mark.type.name === 'font_size')?.attrs.size ?? null)
    })
    return sizes.size === 1 ? [...sizes][0] : null
  }

  #heading(node: Node, next: Node | null): string {
    if (node.attrs.level > 1 || !this.#shorten) return this.#title(node, next)
    const text = outlineText(node)
    const short = this.#shorten(text)
    return `${this.#title(node, next)}\\markboth{${short === text ? this.#plain(node) : escapeLatex(short)}}{}`
  }

  #title(node: Node, next: Node | null): string {
    const command = ['chapter', 'section', 'subsection'][node.attrs.level - 1]
    const plain = this.#plain(node)
    const title = this.#inline(node, ' ')
    if (isContentsTitle(node, next)) {
      return `\\${command}*{${this.#label(node)}${title}}\n\\pdfbookmark[${node.attrs.level - 1}]{${plain}}{otexcontents}`
    }
    if (node.attrs.numbered) return `\\${command}[{${plain}}]{${title}}${this.#label(node)}`
    // Sans `\phantomsection`, le lien de la table des matières mènerait au dernier titre numéroté.
    return `\\${command}*{${this.#label(node) || '\\phantomsection{}'}${title}}\n\\addcontentsline{toc}{${command}}{${plain}}`
  }

  /** Le contenu d'une figure, quand `columns` images partagent la ligne. */
  #figure(node: Node, columns = 1): string {
    const align = { left: 'raggedright', center: 'centering', right: 'raggedleft' }[node.attrs.align as SideAlign]
    const caption = node.firstChild!
    const text = this.#inline(caption, '\\leavevmode\\\\{}')
    const plain = this.#plain(caption)
    const lines = [`\\includegraphics[width=${px(figureSize(node, this.#sheet, columns).width)}]{${this.#imageName(node.attrs.src)}}`]
    if (!node.attrs.numbered) lines.unshift(...[this.#label(node)].filter(Boolean))
    if (align !== 'centering') lines.push(`\\captionsetup{justification=${align}}`)
    if (node.attrs.numbered) {
      // Sans légende, il ne doit pas rester de tiret après le numéro.
      if (!text) lines.push('\\captionsetup{labelsep=none}')
      lines.push(`\\caption[{${plain}}]{${text}}${this.#label(node)}`)
    } else if (text) lines.push(`\\caption*{${text}}`)
    return `\\${align}\n${lines.join('\n')}`
  }

  #row(node: Node): string {
    const width = px(columnWidth(this.#sheet, node.childCount))
    return node.children
      .map((figure) => `\\begin{minipage}[t]{${width}}\n${this.#figure(figure, node.childCount)}\n\\end{minipage}`)
      .join('\\hfill\n')
  }

  /** La pénalité garde un tableau court entier s'il tient sur une page. */
  #table(node: Node): string {
    const [caption, table] = node.children
    const { width, borders, header, numbered } = node.attrs
    const total = (this.#sheet.textWidth * width) / 100
    const columns = columnShares(table).map((share) => `p{${px(share * total - 2 * CELL_PADDING)}}`)
    const side = borders === 'grid' ? '|' : ''
    const rule = (size: number) => `\\otexrule{${px(total + (borders === 'grid' ? 1 : 0))}}{${px(size)}}`
    const outer = borders === 'none' ? '' : `\\noalign{${rule(borders === 'grid' ? 1 : 1.5)}}\n`
    const inner = `\\noalign{\\penalty${isLongTable(table) ? 0 : 500}${borders === 'grid' ? rule(1) : ''}}\n`

    const rows = table.children.map((row, index) => {
      const cells = columns.map((_, column) => {
        const cell = row.maybeChild(column)
        const align = { left: '\\raggedright', center: '\\centering', right: '\\raggedleft' }[(cell?.attrs.align ?? 'left') as SideAlign]
        const bold = header && index === 0 ? '\\bfseries' : ''
        return `${align}${bold}{}${cell ? this.#inline(cell, '\\leavevmode\\\\{}') : ''}`
      })
      return `${cells.join(' & ')}\\tabularnewline\n`
    })
    const head = header ? `${rows.shift()}${borders === 'none' ? '' : `\\noalign{${rule(1)}}\n`}` : ''

    const text = this.#inline(caption, '\\leavevmode\\\\{}')
    const plain = this.#plain(caption)
    let title = ''
    if (numbered) title = `\\caption[{${plain}}]{${text}}${this.#label(node)}\\tabularnewline\n`
    else if (text) title = `\\caption*{${text}}\\tabularnewline\n`

    return [
      `${numbered ? '' : this.#label(node)}{\\renewcommand{\\arraystretch}{\\otexstretch}${numbered && !text ? '\\captionsetup{labelsep=none}' : ''}\\begin{longtable}{${side}${columns.join(side)}${side}}\n`,
      `${title}${outer}${head}\\endfirsthead\n`,
      `${outer}${head}\\endhead\n`,
      `${outer}\\endfoot\n`,
      rows.join(inner),
      `\\end{longtable}${numbered ? '' : '\\addtocounter{table}{-1}'}}`,
    ].join('')
  }

  #list(node: Node, environment: string): string {
    const items: string[] = []
    node.forEach((item) => items.push(`\\item{}${this.blocks(item)}`))
    return `\\begin{${environment}}\n${items.join('\n')}\n\\end{${environment}}`
  }

  blocks(parent: Node): string {
    const blocks: string[] = []
    let pageIsEmpty = true
    parent.forEach((node, _, index) => {
      switch (node.type.name) {
        case 'paragraph':
          blocks.push(this.#paragraph(node))
          break
        case 'heading':
          blocks.push(this.#heading(node, parent.maybeChild(index + 1)))
          break
        case 'equation':
          blocks.push(this.#equation(node))
          break
        case 'bibliography':
          blocks.push(this.#bibliography())
          break
        case 'contents':
          blocks.push(`\\otexcontents{${LIST_FILES[node.attrs.kind as ListKind]}}{${node.attrs.depth}}`)
          break
        case 'figure':
          blocks.push(float(this.#figure(node)))
          break
        case 'figure_row':
          blocks.push(float(this.#row(node)))
          break
        case 'table_figure':
          blocks.push(this.#table(node))
          break
        case 'blockquote':
          blocks.push(`\\begin{otexquote}\n${this.blocks(node)}\n\\end{otexquote}`)
          break
        case 'bullet_list':
          blocks.push(this.#list(node, 'itemize'))
          break
        case 'ordered_list':
          blocks.push(this.#list(node, 'enumerate'))
          break
        case 'latex_block':
          blocks.push(node.textContent)
          break
        case 'part_edge':
          return
        case 'page_break':
          // Sans `\mbox{}`, LaTeX ignorerait un saut sur une page encore vide.
          blocks.push(pageIsEmpty ? '\\mbox{}\\newpage' : '\\newpage')
          break
        default:
          throw new Error(`Élément sans équivalent LaTeX : ${node.type.name}`)
      }
      pageIsEmpty = node.type.name === 'page_break'
    })
    return blocks.join('\n\n')
  }
}

export function fontOptions(font: FontId) {
  const files: { bold: string; italic: string; boldItalic: string; smallCaps?: string } = FONTS[font].files
  const options = [
    `BoldFont=${files.bold}`,
    `ItalicFont=${files.italic}`,
    `BoldItalicFont=${files.boldItalic}`,
    ...(files.smallCaps ? [`SmallCapsFont=${files.smallCaps}`] : []),
  ]
  return `{${FONTS[font].files.regular}}[${options.join(',')}]`
}

export function usedFonts(doc: Node): FontId[] {
  const fonts = new Set<FontId>()
  doc.descendants((node) => {
    for (const mark of node.marks) if (mark.type.name === 'font_family') fonts.add(mark.attrs.font)
  })
  return [...fonts]
}

const showsTotal = ({ header, footer }: Bands) => [...header, ...footer].some(({ show }) => show === 'pages')
const LAST_PAGE = '\\label{otexlastpage}'

/** L'en-tête et le pied de page. Le centre reste au milieu, quelle que soit la longueur des côtés. */
function pageStyle(doc: Node, bands: Bands, sheet: Sheet): string {
  if (isEmptyBand(bands.header) && isEmptyBand(bands.footer)) return '\\pagestyle{empty}'
  const size = doc.attrs.fontSize * BAND_SCALE
  const draw = (band: Band, rule: boolean) => {
    if (isEmptyBand(band)) return ''
    const share = slotShare(band)
    const slot = ({ show, text = '' }: Slot) => {
      const content = {
        none: '',
        title: escapeLatex(fitTitle(documentTitle(doc) ?? '', share, sheet.textWidth, size * PX_PER_PT)),
        chapter: '\\leftmark',
        page: '\\thepage',
        pages: `Page~\\thepage{} ${doc.attrs.language === 'fr' ? 'sur' : 'of'}~\\pageref*{${LAST_PAGE.slice(7, -1)}}`,
        text: escapeLatex(text),
      }[show]
      return content && `\\otexslot{${px(sheet.textWidth * share)}}{${content}}`
    }
    const [left, center, right] = band.map(slot)
    const line = rule ? `\\rlap{\\smash{\\lower${px(RULE_DROP)}\\hbox{\\vrule width\\textwidth height${px(1)}}}}` : ''
    return `\\normalfont${fontSize(size, 1.2)}${line}\\rlap{${left}}\\hss ${center}\\hss\\llap{${right}}`
  }
  return `\\makeatletter
\\newcommand{\\otexslot}[2]{\\sbox{\\otexformula}{#2}\\ifdim\\wd\\otexformula>#1\\resizebox{#1}{!}{\\usebox{\\otexformula}}\\else\\usebox{\\otexformula}\\fi}
\\newcommand{\\ps@otex}{\\let\\@mkboth\\@gobbletwo\\let\\chaptermark\\@gobble\\let\\sectionmark\\@gobble
  \\def\\@oddhead{${draw(bands.header, bands.rule)}}\\let\\@evenhead\\@oddhead
  \\def\\@oddfoot{${draw(bands.footer, false)}}\\let\\@evenfoot\\@oddfoot}
\\makeatother
\\pagestyle{otex}`
}

export const BABEL: Record<Language, string> = { fr: 'french', en: 'english' }
/** Les usages de babel que la page affichée ne suit pas. */
const FRENCH = `\\frenchsetup{StandardLists=true,AutoSpacePunctuation=false,SmallCapsFigTabCaptions=false,FrenchFootnotes=false,AutoSpaceFootnotes=false}
`

/** La page de garde seule. Elle emploie la boîte `\otexformula`. */
export const titlePageToLatex = (page: TitlePage, language: Language, sheet: Sheet, pathOf: (src: string) => string): string =>
  new LatexWriter(1, NO_REFERENCES, new Map(), sheet, null, pathOf).titlePage(page, language)

/**
 * Traduit le document en LaTeX. Les mesures reprennent celles de la page affichée.
 * `extra` contient les commandes ajoutées par l'auteur au début de son fichier.
 */
export function toLatex(doc: Node, references: References = NO_REFERENCES, extra = ''): LatexDocument {
  const { language, font, fontSize: size, lineSpacing, bands, titlePage } = doc.attrs as {
    language: Language
    font: FontId
    fontSize: number
    lineSpacing: number
    bands: Bands
    titlePage: TitlePage | null
  }
  const lineHeight = lineHeightOf(lineSpacing)
  const classSize = size <= 10 ? 10 : size >= 12 ? 12 : 11
  const title = (scale: number, height: number) => `\\bfseries\\raggedright${fontSize(size * scale, height)}`

  const sheet = sheetOf(doc.attrs)
  const { width, height, margin } = sheet.mm
  const places = bandPlaces(sheet)
  const shares = [bands.header, bands.footer].filter((band) => band.some(({ show }) => show === 'chapter')).map(slotShare)
  const shorten = (title: string) => fitTitle(title, Math.min(...shares), sheet.textWidth, size * BAND_SCALE * PX_PER_PT)
  const writer = new LatexWriter(lineHeight, references, targetsById(doc), sheet, shares.length ? shorten : null)
  const body = `${titlePage ? `${writer.titlePage(titlePage, language)}\n\n` : ''}${writer.blocks(doc)}`
  const { title: pdfTitle = '', author = '' } = titlePage?.fields ?? {}
  const source = `\\documentclass[${classSize}pt,openany]{report}
\\usepackage[paperwidth=${width}mm,paperheight=${height}mm,margin=${margin}mm,headheight=12pt,headsep=${px(places.header)},footskip=${px(places.footer)}]{geometry}
\\usepackage{lmodern}
\\usepackage{amsmath,amssymb}
\\usepackage[no-math]{fontspec}
\\usepackage[${BABEL[language]}]{babel}
${language === 'fr' ? FRENCH : ''}\\usepackage{xcolor}
\\usepackage[normalem]{ulem}
\\usepackage{enumitem}
\\usepackage{titlesec}
\\usepackage{graphicx}
\\usepackage{float}
\\usepackage{caption}
\\usepackage{longtable}
\\usepackage[bottom]{footmisc}
\\setmainfont${fontOptions(font)}
${usedFonts(doc)
  .map((used) => `\\newfontfamily${fontCommand(used)}${fontOptions(used)}`)
  .join('\n')}
\\renewcommand{\\normalsize}{${fontSize(size, lineHeight)}}
\\normalsize
\\setlength{\\parindent}{0pt}
\\setlength{\\parskip}{${px(12)}}
\\setlength{\\emergencystretch}{2em}
\\raggedbottom
\\titleclass{\\chapter}{straight}
\\titleformat{\\chapter}[display]{${title(1.467, 1.35)}}{\\normalfont${fontSize(size * 0.94, lineHeight)}\\color[HTML]{5C5C5C}\\MakeUppercase{\\chaptertitlename\\ \\thechapter}}{0pt}{}
\\titleformat{\\section}{${title(1.133, 1.4)}}{\\thesection}{0.6em}{}
\\titleformat{\\subsection}{${title(1, lineHeight)}}{\\thesubsection}{0.6em}{}
\\titlespacing*{\\chapter}{0pt}{${px(28)}}{${px(12)}}
\\titlespacing*{\\section}{0pt}{${px(8)}}{${px(-4)}}
\\titlespacing*{\\subsection}{0pt}{${px(8)}}{${px(-4)}}
\\setlistdepth{20}
\\renewlist{itemize}{itemize}{20}
\\renewlist{enumerate}{enumerate}{20}
\\setlist{topsep=0pt,partopsep=0pt,itemsep=${px(-8)},parsep=\\parskip,leftmargin=${px(28)}}
\\setlist[itemize]{label=\\textbullet}
\\setlist[enumerate]{label=\\arabic*.}
\\newenvironment{otexquote}{\\list{}{\\leftmargin${px(32)}\\rightmargin\\leftmargin\\topsep0pt\\partopsep0pt\\parsep\\parskip\\listparindent0pt}\\item\\relax}{\\endlist}
\\setlength{\\intextsep}{${px(8)}}
\\newcommand{\\differentialD}{\\mathrm{d}}
\\newcommand{\\exponentialE}{\\mathrm{e}}
\\newcommand{\\imaginaryI}{\\mathrm{i}}
\\newcommand{\\imaginaryJ}{\\mathrm{j}}
\\newcommand{\\doubleprime}{\\prime\\prime}
\\providecommand{\\lt}{<}
\\providecommand{\\gt}{>}
\\providecommand{\\degree}{{}^\\circ}
\\newsavebox{\\otexformula}
\\newsavebox{\\otexnumber}
\\newlength{\\otexroom}
% Une équation centrée sur la page, son numéro à droite. Trop large, elle est réduite.
\\newcommand{\\otexequation}[3]{\\par\\vspace{${px(4)}}\\noindent
  \\sbox{\\otexnumber}{#2}\\sbox{\\otexformula}{${fontSize(size, 1.2)}$\\displaystyle #3$}%
  \\setlength{\\otexroom}{\\dimexpr\\linewidth-\\wd\\otexnumber\\relax}%
  \\ifdim\\wd\\otexformula>\\otexroom\\sbox{\\otexformula}{\\resizebox{\\otexroom}{!}{\\usebox{\\otexformula}}}\\fi
  \\setlength{\\otexroom}{\\wd\\otexnumber}%
  \\hbox to\\linewidth{\\strut\\hskip #1\\relax\\usebox{\\otexformula}\\hfil\\usebox{\\otexnumber}}\\par\\vspace{${px(4)}}}
\\counterwithout*{footnote}{chapter}
\\renewcommand{\\footnotesize}{${fontSize(size * NOTE_SCALE, 1.3)}}
\\setlength{\\footnotesep}{${pt(size * NOTE_SCALE * 1.3 * 0.7 + 3 / PX_PER_PT)}}
\\setlength{\\skip\\footins}{${px(16)}}
\\makeatletter
\\AtBeginDocument{\\renewcommand{\\@makefntext}[1]{\\setlength{\\parindent}{0pt}\\hangindent${px(22)}\\noindent\\hb@xt@${px(22)}{\\@arabic\\c@footnote.\\hfil}#1}}
\\renewcommand{\\footnoterule}{\\kern-${px(7)}\\hrule width 0.4\\columnwidth height ${px(1)}\\kern${px(6)}}
\\makeatother
\\setlength{\\tabcolsep}{${px(CELL_PADDING)}}
\\setlength{\\arrayrulewidth}{${px(1)}}
\\newcommand{\\otexstretch}{${(1 + 8 / (size * lineHeight * PX_PER_PT)).toFixed(3)}}
% Un filet de la largeur du tableau, collé à la ligne qui suit.
\\newcommand{\\otexrule}[2]{\\hbox to \\textwidth{\\hfil\\vrule height #2 width #1\\hfil}\\nobreak}
\\setlength{\\LTpre}{${px(20)}}
\\setlength{\\LTpost}{${px(2)}}
\\setlength{\\LTcapwidth}{\\textwidth}
${language === 'fr' ? '\\addto\\captionsfrench{\\renewcommand{\\tablename}{Tableau}}\n' : ''}\\DeclareCaptionFont{otex}{${fontSize(size * 0.9, lineHeight)}}
\\DeclareCaptionLabelSeparator{otex}{ — }
\\captionsetup{font=otex,labelsep=otex,justification=centering,singlelinecheck=false,skip=${px(8)}}
\\usepackage[hidelinks,linktoc=all,unicode,bookmarksnumbered]{hyperref}
\\hypersetup{pdftitle={${escapeLatex(pdfTitle)}},pdfauthor={${escapeLatex(author)}}}
\\makeatletter
% Une table garde les réglages de la page affichée. Plusieurs peuvent lire le même fichier.
\\newcommand{\\otexcontents}[2]{\\par\\nobreak\\vskip\\parskip\\begingroup\\parskip0pt\\c@tocdepth#2\\relax\\let\\addvspace\\@gobble\\makeatletter\\@input{\\jobname.#1}\\endgroup}
\\newcommand{\\otexlistfile}[1]{\\AtEndDocument{\\if@filesw\\expandafter\\newwrite\\csname tf@#1\\endcsname\\immediate\\expandafter\\openout\\csname tf@#1\\endcsname\\jobname.#1\\relax\\fi}}
% Niveau, retrait, largeur du numéro, points de conduite, titre, page.
\\newcommand{\\otexentry}[6]{\\ifnum#1>\\c@tocdepth\\else{\\parindent#2\\relax\\leftskip\\parindent\\rightskip2.55em plus 4em\\parfillskip-2.55em\\relax
  \\interlinepenalty\\@M\\@tempdima#3\\relax\\advance\\leftskip\\@tempdima\\ifnum#1=1 \\bfseries\\fi
  \\leavevmode\\null\\nobreak\\hskip-\\leftskip#5\\nobreak#4\\nobreak\\hb@xt@1.55em{\\hfil#6}\\par}\\fi}
\\newcommand{\\otexdots}{\\leaders\\hbox{$\\m@th\\mkern4.5mu\\hbox{.}\\mkern4.5mu$}\\hfill}
\\renewcommand{\\l@chapter}{\\vskip${px(6)}\\otexentry{1}{0em}{1.6em}{\\hfill}}
\\renewcommand{\\l@section}{\\otexentry{2}{1.6em}{2.4em}{\\otexdots}}
\\renewcommand{\\l@subsection}{\\otexentry{3}{4em}{3.2em}{\\otexdots}}
\\renewcommand{\\l@figure}{\\otexentry{0}{0em}{2.8em}{\\otexdots}}
\\let\\l@table\\l@figure
\\makeatother
${listFiles(doc)}
${pageStyle(doc, bands, sheet)}
${extra}\\begin{document}
${body}${showsTotal(bands) ? `\n${LAST_PAGE}` : ''}
\\end{document}
`
  return { source, images: writer.images }
}
