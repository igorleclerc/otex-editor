import type { Mark, Node, Schema } from 'prosemirror-model'
import type { Language } from '../i18n/translate'
import { naturalWidth, type Picture } from './image'
import { mathError } from './math'
import { readLayout, type PageLayout } from './page-layout'
import { bodyOf, edgeNode, type Part } from './parts'
import { schema, type SideAlign } from './schema'
import { DEFAULT_SHEET, sheetOf } from './sheet'
import type { CitationStyle, Source } from './sources'
import { fontCommand } from './latex'
import { ACCENTS, CHARACTERS, LIGATURES } from './latex-characters'
import { readDefinitions, type Definitions } from './latex-macros'
import { inlineText } from './latex-paint'
import { readDescribed, readNative, TITLE_COMMAND, type Native } from './native'
import { labelId } from './targets'
import { TexError, tokenize, type TexNode } from './tex-tokens'
import { FONTS, type FontId } from './typography'
import { isSafeUrl } from './url'

const { nodes, marks } = schema

/** Un élément du document et le passage du fichier dont il vient. */
export interface TexBlock {
  node: Node
  start: number
  end: number
}

export interface TexDocument {
  blocks: TexBlock[]
  /** Le texte du document commence après `\begin{document}` et finit avant `\end{document}`. */
  bodyStart: number
  bodyEnd: number
  /** Le nom que le fichier donne à chaque cible, d'après le nôtre. */
  labels: Map<string, string>
  /** Les réglages du fichier que la page peut suivre. */
  settings: { hasChapters: boolean; fontSize: number; lineSpacing: number; citationStyle: CitationStyle; sources: Source[]; language: Language; layout: PageLayout | null }
  latex: LatexSettings
  /** Les fichiers que le préambule inclut, à la suite. */
  included?: string
  /** Les chapitres gardés dans leur propre fichier. */
  parts: Part[]
  /** Présent si OTex a créé le fichier : il peut alors en changer tous les réglages. */
  native?: Native
}

/** Ce qu'il faut savoir du fichier pour montrer les passages laissés en LaTeX. */
export interface LatexSettings {
  definitions: Definitions
  pictures: ReadonlyMap<string, Picture>
  isFrench: boolean
  /** `\maketitle` prend toute une page. */
  hasTitlePage: boolean
}

export interface TexFiles {
  /** Les images, d'après le chemin écrit dans le fichier. */
  pictures: ReadonlyMap<string, Picture>
  sources: Source[]
  /** Les fichiers que le préambule inclut, à la suite. */
  included?: string
  /** Les chapitres gardés dans leur propre fichier, déjà réunis dans le texte. */
  parts?: Part[]
}

/** Levée quand un passage n'a pas d'équivalent : il reste en LaTeX. */
class Unsupported extends Error {}
const unsupported = (): never => {
  throw new Unsupported()
}

const HEADINGS = ['chapter', 'section', 'subsection', 'subsubsection']

const MARKS: Record<string, () => Mark> = {
  textbf: () => marks.strong.create(),
  textit: () => marks.em.create(),
  emph: () => marks.em.create(),
  underline: () => marks.underline.create(),
  uline: () => marks.underline.create(),
  textsc: () => marks.small_caps.create(),
  textsuperscript: () => marks.superscript.create(),
  textsubscript: () => marks.subscript.create(),
}
/** Elles changent tout ce qui les suit dans leur groupe. */
const SWITCHES: Record<string, () => Mark> = {
  bf: MARKS.textbf,
  bfseries: MARKS.textbf,
  it: MARKS.textit,
  itshape: MARKS.textit,
  em: MARKS.textit,
  sc: MARKS.textsc,
  scshape: MARKS.textsc,
}

/** « {\\fontsize{14}{16.8}\\selectfont texte} » ou « {\\otextexgyreheros texte} ». */
const FONT_GROUP = /^\{\\(?:fontsize\{([\d.]{1,5})\}\{[\d.]+\}\\(selectfont)|(otex[a-z]+)) /
const FONT_COMMANDS = new Map((Object.keys(FONTS) as FontId[]).map((font) => [fontCommand(font).slice(1), font]))

const CITATIONS = /^(cite|citep|parencite|autocite|citet|textcite)$/
const REFERENCES: Record<string, 'label' | 'number' | 'page'> = {
  ref: 'number',
  eqref: 'number',
  autoref: 'label',
  cref: 'label',
  Cref: 'label',
  pageref: 'page',
}

/** Une suite de morceaux que l'on lit dans l'ordre. */
class Cursor {
  index = 0
  constructor(readonly items: TexNode[]) {}

  get current(): TexNode | undefined {
    return this.items[this.index]
  }
  get previousEnd() {
    return this.items[this.index - 1].end
  }
  next(): TexNode | undefined {
    return this.items[this.index++]
  }
  skipSpaces() {
    while (this.current?.type === 'space' || this.current?.type === 'comment') this.index++
  }
  isText(value: string) {
    const { current } = this
    return current?.type === 'text' && current.value === value
  }
  star(): boolean {
    const found = this.isText('*')
    if (found) this.index++
    return found
  }
  /** Un argument entre accolades. LaTeX accepte une espace avant. */
  argument(): TexNode & { type: 'group' } {
    const from = this.index
    this.skipSpaces()
    if (this.current?.type === 'group') return this.next() as TexNode & { type: 'group' }
    this.index = from
    return unsupported()
  }
  /** Un argument entre crochets, s'il y en a un. */
  option(): TexNode[] | null {
    if (!this.isText('[')) return null
    const from = this.index + 1
    for (let index = from; index < this.items.length; index++) {
      const item = this.items[index]
      if (item.type === 'text' && item.value === ']') {
        this.index = index + 1
        return this.items.slice(from, index)
      }
    }
    return null
  }
  /** Tout ce qui ressemble à des arguments, pour une commande inconnue. */
  allArguments() {
    this.star()
    while (this.current?.type === 'group' || this.option()) if (this.current?.type === 'group') this.index++
  }
}

class TexReader {
  readonly #source: string
  readonly #files: TexFiles
  /** Le premier niveau de titre du fichier : chapitre ou section, selon la classe. */
  readonly #firstLevel: number
  /** Le titre que LaTeX écrit avant la liste des sources. */
  get #bibliographyTitle() {
    const isFrench = /^[^%\n]*(french|francais)/m.test(this.#source)
    if (this.#firstLevel) return isFrench ? 'Références' : 'References'
    return isFrench ? 'Bibliographie' : 'Bibliography'
  }
  /** OTex écrit ce titre à part dans ses propres fichiers. */
  #contentsTitle(kind: 'headings' | 'figures' | 'tables'): string {
    if (this.#isNative) return ''
    const [command, french, english] = {
      headings: ['contentsname', 'Table des matières', 'Contents'],
      figures: ['listfigurename', 'Table des figures', 'List of Figures'],
      tables: ['listtablename', 'Liste des tableaux', 'List of Tables'],
    }[kind]
    const chosen = new RegExp(`\\\\${command}\\}?\\s*\\{([^{}\\\\]+)\\}`).exec(this.#source)?.[1]
    return chosen ?? (/^[^%\n]*(french|francais)/m.test(this.#source) ? french : english)
  }
  readonly #ids = new Map<string, string>()

  readonly #isNative: boolean
  readonly #ligatures: typeof LIGATURES

  readonly #latex: LatexSettings

  constructor(source: string, files: TexFiles, firstLevel: number, items: TexNode[], isNative: boolean, latex: LatexSettings) {
    this.#latex = latex
    // OTex écrit les apostrophes courbes telles quelles : une droite l'est restée exprès.
    this.#ligatures = isNative ? LIGATURES.slice(0, -2) : LIGATURES
    this.#source = source
    this.#isNative = isNative
    this.#files = files
    this.#firstLevel = firstLevel
    this.#findLabels(items)
  }

  get labels() {
    return new Map([...this.#ids].map(([label, id]) => [id, label]))
  }

  #text(items: TexNode[]): string {
    return items.length ? this.#source.slice(items[0].start, items.at(-1)!.end) : ''
  }

  /** Les renvois peuvent précéder leur cible : tous les noms sont lus d'abord. */
  #findLabels(items: TexNode[]) {
    const add = (label: string) => {
      this.#ids.set(label, labelId(label))
    }
    items.forEach((item, index) => {
      const next = items[index + 1]
      if (item.type === 'command' && item.name === 'label' && next?.type === 'group') add(this.#text(next.children))
      const latex = item.type === 'math' ? item.latex : item.type === 'environment' ? this.#source.slice(item.bodyStart, item.bodyEnd) : ''
      if (item.type === 'math' || (item.type === 'environment' && !item.children.length)) {
        for (const [, label] of latex.matchAll(/\\label\{([^{}]*)\}/g)) add(label)
      }
      if ('children' in item) this.#findLabels(item.children)
    })
  }

  #label(cursor: Cursor): string {
    return this.#ids.get(this.#text(cursor.argument().children)) ?? unsupported()
  }

  /** Le nom écrit juste après un titre. */
  #labelAfter(cursor: Cursor): string | null {
    const from = cursor.index
    cursor.skipSpaces()
    const { current } = cursor
    if (current?.type === 'command' && current.name === 'label') {
      cursor.next()
      return this.#label(cursor)
    }
    cursor.index = from
    return null
  }

  #raw(start: number, end: number): Node {
    const latex = this.#source.slice(start, end)
    return nodes.latex_inline.create({ latex, text: inlineText(latex, this.#latex) })
  }

  /** Le contenu d'un paragraphe, d'un titre, d'une légende ou d'une cellule. */
  inline(items: TexNode[], active: readonly Mark[] = [], allowNotes = true): Node[] {
    const result: Node[] = []
    const cursor = new Cursor(items)
    let current = active
    const write = (text: string) => {
      if (text) result.push(schema.text(text, current as Mark[]))
    }
    while (cursor.current) {
      const from = cursor.index
      const item = cursor.next()!
      try {
        switch (item.type) {
          case 'space':
            write(' ')
            break
          case 'text':
            if (/^[&#^_]$/.test(item.value)) unsupported()
            write(item.value === '~' ? '\u00a0' : this.#ligatures.reduce((text, [from, to]) => text.replace(from, to), item.value))
            break
          case 'comment':
            // Un « % » seul ne sert qu'à avaler la fin de la ligne.
            if (this.#source.slice(item.start + 1, item.end).trim()) unsupported()
            break
          case 'math': {
            const latex = item.latex.replace(/\s+/g, ' ').trim()
            if (item.display || !latex || mathError(latex)) unsupported()
            result.push(nodes.inline_equation.create({ latex }, null, current))
            break
          }
          case 'group': {
            const [, size, select, font] = FONT_GROUP.exec(this.#source.slice(item.start, item.start + 60)) ?? []
            if (Number(size) > 0 || FONT_COMMANDS.has(font)) {
              const mark = font ? marks.font_family.create({ font: FONT_COMMANDS.get(font)! }) : marks.font_size.create({ size: Number(size) })
              const command = item.children.findIndex((child) => child.type === 'command' && child.name === (select ?? font))
              const rest = item.children.slice(command + 1)
              result.push(...this.inline(rest[0]?.type === 'space' ? rest.slice(1) : rest, mark.addToSet(current), allowNotes))
              break
            }
            // Une commande inconnue pourrait changer tout le reste du groupe : il reste entier.
            for (const child of item.children) {
              if (child.type === 'command' && !this.#isKnown(child.name)) unsupported()
            }
            result.push(...this.inline(item.children, current, allowNotes))
            break
          }
          case 'command':
            if (item.name in SWITCHES) {
              current = SWITCHES[item.name]().addToSet(current)
              if (cursor.current?.type === 'space') cursor.next()
            } else result.push(...this.#command(item.name, cursor, current, allowNotes))
            break
          default:
            unsupported()
        }
      } catch (error) {
        if (!(error instanceof Unsupported)) throw error
        cursor.index = from + 1
        if (item.type === 'command') cursor.allArguments()
        result.push(this.#raw(item.start, cursor.previousEnd))
      }
    }
    return result
  }

  #isKnown(name: string) {
    return (
      name in MARKS || name in SWITCHES || name in CHARACTERS || name in ACCENTS || name in REFERENCES ||
      CITATIONS.test(name) || /^(\\|newline|footnote|href|url)$/.test(name)
    )
  }

  #command(name: string, cursor: Cursor, active: readonly Mark[], allowNotes: boolean): Node[] {
    const write = (text: string) => [schema.text(text, active as Mark[])]
    if (name in MARKS) return this.inline(cursor.argument().children, MARKS[name]().addToSet(active), allowNotes)
    if (name in CHARACTERS) {
      // LaTeX avale l'espace après un nom fait de lettres, et `{}` ne sert qu'à la garder.
      if (/^[a-zA-Z]/.test(name)) {
        const { current } = cursor
        if (current?.type === 'space' || (current?.type === 'group' && !current.children.length)) cursor.next()
      }
      return write(CHARACTERS[name])
    }
    if (name in ACCENTS) return write(this.#accent(name, cursor))
    if (name in REFERENCES) {
      const target = this.#ids.get(this.#text(cursor.argument().children))
      if (!target) return unsupported()
      return [nodes.cross_reference.create({ target, form: REFERENCES[name] }, null, active)]
    }
    if (CITATIONS.test(name)) {
      const page = this.#text(cursor.option() ?? [])
      if (cursor.isText('[') || /[\\{}$]/.test(page)) unsupported()
      const keys = this.#text(cursor.argument().children).split(',').map((key) => key.trim())
      if (!keys.every((key) => this.#files.sources.some((source) => source.key === key))) unsupported()
      const items = keys.map((key, index) => ({ key, page: index === keys.length - 1 ? page.replace(/^pp?\.[~ ]*/, '') : '', ...(/^(citet|textcite)$/.test(name) && { prose: true }) }))
      return [nodes.citation.create({ items }, null, active)]
    }
    switch (name) {
      case '\\':
        if (cursor.star() || cursor.option()) unsupported()
        cursor.skipSpaces()
        // « {} » empêche seulement de lire un crochet comme une option.
        if (cursor.current?.type === 'group' && !cursor.current.children.length) {
          cursor.next()
          cursor.skipSpaces()
        }
        return [nodes.hard_break.create()]
      case 'newline':
        return [nodes.hard_break.create()]
      case 'footnote': {
        if (!allowNotes) unsupported()
        const { children } = cursor.argument()
        if (children.some(({ type }) => type === 'parbreak')) unsupported()
        return [nodes.footnote.create(null, trim(this.inline(children, [], false)))]
      }
      case 'href':
      case 'url': {
        const href = this.#text(cursor.argument().children).replace(/\\([%#&_~])/g, '$1')
        if (!isSafeUrl(href)) unsupported()
        const linked = marks.link.create({ href }).addToSet(active)
        return name === 'url' ? [schema.text(href, linked)] : this.inline(cursor.argument().children, linked, false)
      }
    }
    return unsupported()
  }

  #accent(name: string, cursor: Cursor): string {
    if (/[a-z]/i.test(name)) cursor.skipSpaces()
    const { current } = cursor
    let letter: string
    if (current?.type === 'text') {
      // La lettre accentuée est la première du mot qui suit.
      letter = current.value[0]
      const rest = current.value.slice(1)
      cursor.items[cursor.index] = { ...current, value: rest, start: current.start + 1 }
      if (!rest) cursor.next()
    } else if (current?.type === 'group') {
      letter = this.#text(current.children).replace(/^\\i$/, 'i')
      cursor.next()
    } else if (current?.type === 'command' && current.name === 'i') {
      letter = 'i'
      cursor.next()
      if (cursor.current?.type === 'space') cursor.next()
    } else return unsupported()
    if (!/^\p{L}$/u.test(letter)) unsupported()
    return (letter + ACCENTS[name]).normalize('NFC')
  }

  /** Les éléments qui se suivent dans le texte. Rien n'est perdu : ce qui est inconnu reste en LaTeX. */
  blocks(items: TexNode[], align: 'left' | 'center' | 'justify' = 'justify'): TexBlock[] {
    const result: TexBlock[] = []
    const cursor = new Cursor(items)
    let line: TexNode[] = []

    const add = (node: Node, start: number, end: number) => result.push({ node, start, end })
    const addRaw = (start: number, end: number) =>
{
      const latex = this.#source.slice(start, end).trim()
      const isTitlePage = this.#latex.hasTitlePage && /^\\maketitle\b/.test(latex)
      add(nodes.latex_block.create({ isTitlePage }, schema.text(latex)), start, end)
    }
    const endParagraph = () => {
      // Un commentaire à la fin du paragraphe reste entre lui et le suivant.
      while (line.length && /^(space|comment)$/.test(line.at(-1)!.type)) line.pop()
      if (!line.length) return
      const [start, end] = [line[0].start, line.at(-1)!.end]
      if (this.#source.slice(start, end) === '\\mbox{}') {
        // Une ligne vide, gardée telle quelle.
        add(nodes.paragraph.create({ align }), start, end)
        line = []
        return
      }
      const content = trim(this.inline(line))
      // Un réglage seul n'est pas un paragraphe.
      if (content.every((node) => node.type === nodes.latex_inline || (node.isText && !node.text!.trim()))) addRaw(start, end)
      else add(nodes.paragraph.create({ align }, content), start, end)
      line = []
    }

    while (cursor.current) {
      const from = cursor.index
      const item = cursor.next()!
      if (item.type === 'parbreak') {
        endParagraph()
        continue
      }
      const described = item.type === 'comment' && !line.length && readDescribed(this.#source, item.start, this.#files.pictures)
      if (described) {
        add(described.node, item.start, described.end)
        while (cursor.current && cursor.current.start < described.end) cursor.next()
        continue
      }
      if ((item.type === 'space' || item.type === 'comment') && !line.length) continue
      const isBlock =
        item.type === 'environment' ||
        (item.type === 'math' && item.display) ||
        (item.type === 'verbatim' && this.#source.startsWith('\\begin', item.start)) ||
        (item.type === 'command' && BLOCK_COMMANDS.test(item.name))
      if (!isBlock) {
        line.push(item)
        continue
      }
      endParagraph()
      try {
        const node = this.#block(item, cursor)
        node.check()
        add(node, item.start, cursor.previousEnd)
      } catch (error) {
        if (!(error instanceof Unsupported || error instanceof RangeError)) throw error
        cursor.index = from + 1
        if (item.type === 'command') cursor.allArguments()
        addRaw(item.start, cursor.previousEnd)
      }
    }
    endParagraph()
    return result
  }

  #block(item: TexNode, cursor: Cursor): Node {
    if (item.type === 'math') return this.#equation(item.latex, false)
    if (item.type === 'environment') return this.#environment(item)
    if (item.type !== 'command') return unsupported()
    const level = HEADINGS.indexOf(item.name) - this.#firstLevel + 1
    if (HEADINGS.includes(item.name)) {
      if (level < 1 || level > 3) unsupported()
      const numbered = !cursor.star()
      cursor.option()
      const title = trim(this.inline(cursor.argument().children))
      return nodes.heading.create({ level, numbered, id: this.#labelAfter(cursor) }, title)
    }
    switch (item.name) {
      case 'otexpart':
      case 'otexend':
        return edgeNode(item.name, Number(this.#text(cursor.argument().children)), this.#files.parts ?? []) ?? unsupported()
      case 'newpage':
      case 'clearpage':
      case 'pagebreak':
        if (cursor.isText('[')) unsupported()
        return nodes.page_break.create()
      case 'tableofcontents':
        return nodes.contents.create({ kind: 'headings', title: this.#contentsTitle('headings') })
      case 'listoffigures':
        return nodes.contents.create({ kind: 'figures', title: this.#contentsTitle('figures') })
      case 'listoftables':
        return nodes.contents.create({ kind: 'tables', title: this.#contentsTitle('tables') })
      case 'bibliography':
        cursor.argument()
        return nodes.bibliography.create({ title: this.#bibliographyTitle })
      case 'printbibliography': {
        const options = this.#text(cursor.option() ?? [])
        // Une option de tri ou de filtre changerait la liste.
        const [, title = this.#bibliographyTitle] = /^(?:title=\{?([^{}\\,]*)\}?|heading=(?:bibintoc|none))?$/.exec(options.trim()) ?? unsupported()
        return nodes.bibliography.create({ title: options.includes('heading=none') ? '' : title })
      }
    }
    return unsupported()
  }

  #environment(item: TexNode & { type: 'environment' }): Node {
    const body = this.#source.slice(item.bodyStart, item.bodyEnd)
    switch (item.name) {
      case 'equation':
        return this.#equation(body, true)
      case 'equation*':
      case 'displaymath':
        return this.#equation(body, false)
      case 'align*':
        return this.#equation(`\\begin{aligned}${body}\\end{aligned}`, false)
      case 'gather*':
        return this.#equation(`\\begin{gathered}${body}\\end{gathered}`, false)
      case 'center':
      case 'flushleft': {
        const [block, ...others] = this.#onlyBlocks(item.children)
        if (others.length || block?.type !== nodes.paragraph) unsupported()
        return nodes.paragraph.create({ align: item.name === 'center' ? 'center' : 'left' }, block.content)
      }
      case 'itemize':
      case 'enumerate':
        return this.#list(item)
      case 'quote':
      case 'quotation':
        return nodes.blockquote.createChecked(null, this.#onlyBlocks(item.children))
      case 'figure':
        return this.#figure(item.children)
      case 'table':
        return this.#table(item.children)
      case 'tabular':
        return this.#tabular(item, null, false, null)
    }
    return unsupported()
  }

  /** Des éléments sans rien entre eux qui se perdrait. */
  #onlyBlocks(items: TexNode[]): Node[] {
    const blocks = this.blocks(items).map(({ node }) => node)
    return blocks.some((node) => node.type === nodes.latex_block) ? unsupported() : blocks
  }

  #equation(body: string, numbered: boolean): Node {
    let id: string | null = null
    const latex = body
      .replace(/\\label\{([^{}]*)\}/g, (_, label) => {
        id = this.#ids.get(label) ?? null
        return ''
      })
      .replace(/\s+/g, ' ')
      .trim()
    if (!latex || mathError(latex)) unsupported()
    return nodes.equation.create({ latex, numbered, id })
  }

  #list(item: TexNode & { type: 'environment' }): Node {
    const entries: TexNode[][] = []
    const cursor = new Cursor(item.children)
    cursor.skipSpaces()
    if (cursor.isText('[')) unsupported()
    while (cursor.current) {
      const child = cursor.next()!
      if (child.type === 'command' && child.name === 'item') {
        if (cursor.isText('[')) unsupported()
        entries.push([])
      } else if (entries.length) entries.at(-1)!.push(child)
      else if (child.type !== 'parbreak') unsupported()
    }
    const children = entries.map((entry) => {
      const blocks = this.#onlyBlocks(entry)
      return nodes.list_item.createChecked(null, blocks.length ? blocks : nodes.paragraph.create())
    })
    return nodes[item.name === 'itemize' ? 'bullet_list' : 'ordered_list'].createChecked(null, children)
  }

  /** Ce que contient une figure ou un tableau flottant. */
  #float(items: TexNode[], isContent: (item: TexNode, cursor: Cursor) => boolean) {
    const cursor = new Cursor(items)
    const float: { caption: Node[] | null; numbered: boolean; id: string | null; align: SideAlign } = {
      caption: null,
      numbered: false,
      id: null,
      align: 'left',
    }
    cursor.skipSpaces()
    cursor.option()
    while (cursor.current) {
      const item = cursor.next()!
      if (item.type === 'space' || item.type === 'parbreak') continue
      if (item.type === 'command' && item.name === 'centering') float.align = 'center'
      else if (item.type === 'command' && item.name === 'raggedright') float.align = 'left'
      else if (item.type === 'command' && item.name === 'raggedleft') float.align = 'right'
      else if (item.type === 'command' && item.name === 'caption' && !float.caption) {
        float.numbered = !cursor.star()
        cursor.option()
        float.caption = trim(this.inline(cursor.argument().children, [], false))
      } else if (item.type === 'command' && item.name === 'label') float.id = this.#label(cursor)
      else if (!isContent(item, cursor)) unsupported()
    }
    return float
  }

  #figure(items: TexNode[]): Node {
    let image: { src: string; pixelWidth: number; pixelHeight: number; width: number } | null = null
    const { caption, numbered, id, align } = this.#float(items, (item, cursor) => {
      if (item.type !== 'command' || item.name !== 'includegraphics' || image) return false
      const options = this.#text(cursor.option() ?? [])
      const picture = this.#files.pictures.get(this.#text(cursor.argument().children).trim()) ?? unsupported()
      image = { ...picture, width: imageWidth(options, picture) }
      return true
    })
    if (!image) return unsupported()
    return nodes.figure.create({ ...(image as object), align, id, numbered }, nodes.caption.create(null, caption))
  }

  #table(items: TexNode[]): Node {
    let content: (TexNode & { type: 'environment' }) | null = null
    const { caption, numbered, id } = this.#float(items, (item) => {
      if (item.type !== 'environment' || item.name !== 'tabular' || content) return false
      content = item
      return true
    })
    return content ? this.#tabular(content, caption, numbered, id) : unsupported()
  }

  #tabular(item: TexNode & { type: 'environment' }, caption: Node[] | null, numbered: boolean, id: string | null): Node {
    const cursor = new Cursor(item.children)
    cursor.skipSpaces()
    cursor.option()
    const columns = this.#text(cursor.argument().children)
    const widths = [...columns.matchAll(/p\{([\d.]+)\s*(cm|mm|in|pt|\\textwidth|\\linewidth)\}/g)].map(
      ([, size, unit]) => Number(size) * UNITS[unit.replace('\\', '')],
    )
    const letters = columns.replace(/p\{[^{}]*\}/g, 'l').replace(/[|\s]/g, '')
    // Des colonnes à la largeur du texte ne se mélangent pas aux autres.
    if (widths.length && widths.length !== letters.length) unsupported()
    if (columns.includes('p{') && !widths.length) unsupported()
    if (!/^[lcr]+$/.test(letters)) unsupported()
    const aligns = [...letters].map((letter) => ({ l: 'left', c: 'center', r: 'right' })[letter] as SideAlign)

    const rows: TexNode[][][] = [[[]]]
    /** Le rang des lignes au-dessus desquelles passe un filet. */
    const rules = new Set<number>()
    const isEmpty = (cell: TexNode[]) => cell.every(({ type }) => type === 'space')
    while (cursor.current) {
      const child = cursor.next()!
      const row = rows.at(-1)!
      if (child.type === 'command' && child.name === '\\') {
        if (cursor.isText('[')) unsupported()
        rows.push([[]])
      } else if (child.type === 'command' && /^(hline|toprule|midrule|bottomrule)$/.test(child.name)) {
        if (cursor.isText('[') || row.length > 1 || !isEmpty(row[0])) unsupported()
        rules.add(rows.length - 1)
      } else if (child.type === 'command' && /^(multicolumn|multirow|cline|cmidrule|addlinespace)$/.test(child.name)) unsupported()
      else if (child.type === 'text' && child.value === '&') row.push([])
      else if (child.type === 'parbreak' || child.type === 'environment') unsupported()
      else row.at(-1)!.push(child)
    }
    if (rows.at(-1)!.length === 1 && isEmpty(rows.at(-1)![0])) rows.pop()
    if (!rows.length || rows.some((row) => row.length > aligns.length)) unsupported()

    const table = rows.map((row) =>
      nodes.table_row.create(
        null,
        aligns.map((align, column) => nodes.table_cell.create({ align, colwidth: widths.length ? [Math.max(1, Math.round(widths[column]))] : null }, trim(this.inline(row[column] ?? [], [], false)))),
      ),
    )
    const header = rows.length > 1 && rules.has(1)
    const borders = columns.includes('|') ? 'grid' : rules.size ? 'rules' : 'none'
    const width = widths.length ? Math.min(100, Math.max(5, Math.round((widths.reduce((sum, size) => sum + size, 0) / 455 + 0.03 * widths.length) * 100))) : 100
    return nodes.table_figure.create({ width, borders, header, numbered, id }, [
      nodes.caption.create(null, caption),
      nodes.table.create(null, table),
    ])
  }
}

/** En points, pour une page ordinaire. */
const UNITS: Record<string, number> = { cm: 28.45, mm: 2.845, in: 72.27, pt: 1, textwidth: 455, linewidth: 455 }

const BLOCK_COMMANDS =
  /^(part|chapter|section|subsection|subsubsection|newpage|clearpage|pagebreak|tableofcontents|listoffigures|listoftables|maketitle|appendix|otexpart|otexend|input|include|bibliography|bibliographystyle|printbibliography)$/

/** Retire les espaces du début et de la fin. */
function trim(content: Node[]): Node[] {
  const result = [...content]
  const cut = (index: number, pattern: RegExp) => {
    const node = result.at(index)
    if (!node?.isText) return false
    const text = node.text!.replace(pattern, '')
    if (text === node.text) return false
    if (text) result[index < 0 ? result.length - 1 : 0] = (node.type.schema as Schema).text(text, node.marks)
    else result.splice(index, 1)
    return !text
  }
  while (cut(0, /^ +/));
  while (cut(-1, / +$/));
  return result
}

/** La largeur d'une image, en pour cent de celle du texte. */
function imageWidth(options: string, picture: Picture): number {
  const share = /width\s*=\s*([\d.]*)\s*\\(?:textwidth|linewidth|columnwidth|hsize)/.exec(options)
  const percent = share ? Number(share[1] || 1) * 100 : naturalWidth(picture, sheetOf({ sheet: DEFAULT_SHEET }))
  return Math.min(100, Math.max(5, Math.round(percent)))
}

/** Lit un fichier `.tex`. Lève une `TexError` si LaTeX non plus ne pourrait pas le lire. */
export function readTex(source: string, files: TexFiles): TexDocument {
  const body = bodyOf(source)
  if (!body) throw new TexError("Ce fichier n'est pas un document LaTeX complet : « \\begin{document} » manque.")
  const native = readNative(source, files.pictures)
  let bodyStart = body.start
  const bodyEnd = body.end
  if (native && source.startsWith(`\n${TITLE_COMMAND}\n`, bodyStart)) bodyStart += TITLE_COMMAND.length + 1
  else if (native) native.settings.titlePage = null
  const items = tokenize(source, bodyStart, bodyEnd)
  const [, options = '', documentClass = ''] = /^[^%\n]*\\documentclass\s*(?:\[([^\]]*)\])?\s*\{([^{}]*)\}/m.exec(source) ?? []
  // Une classe inconnue a des chapitres si le document en contient.
  const hasChapters = /report|book|memoir/i.test(documentClass) || /^[^%\n]*\\chapter\b/m.test(source.slice(bodyStart, bodyEnd))
  const preamble = source.slice(0, body.start - '\\begin{document}'.length)
  const setup = `${files.included ?? ''}\n${preamble}`
  const latex = { definitions: readDefinitions(setup), pictures: files.pictures, isFrench: /^[^%\n]*(french|francais)/m.test(setup), hasTitlePage: /report|book|scrreprt|scrbook/.test(documentClass) ? !/notitlepage|titlepage=false/.test(options) : /\btitlepage\b(?!=false)/.test(options) }
  const reader = new TexReader(source, files, hasChapters ? 0 : 1, items, !!native, latex)
  return {
    blocks: reader.blocks(items),
    bodyStart,
    bodyEnd,
    labels: reader.labels,
    latex,
    included: files.included,
    parts: files.parts ?? [],
    ...(native && { native: { extra: native.extra } }),
    settings: {
      hasChapters,
      fontSize: Number(/\b(1[0-2])pt\b/.exec(options)?.[1] ?? 10),
      lineSpacing: /^[^%\n]*\\doublespacing/m.test(preamble) ? 2 : /^[^%\n]*\\onehalfspacing/m.test(preamble) ? 1.5 : 1,
      citationStyle:
        /\\usepackage\s*\[[^\]]*style\s*=\s*(numeric|ieee|nature|science|chem|phys|trad)/.test(preamble) ||
        /\\bibliographystyle\{(ieee|plain|unsrt|abbrv|acm)/i.test(source) ||
        (/\\usepackage\s*(\[[^\]]*\])?\s*\{biblatex\}/.test(preamble) && !/style\s*=/.test(preamble))
          ? 'ieee'
          : /\\usepackage\s*\[[^\]]*style\s*=\s*authoryear/.test(preamble)
            ? !latex.isFrench
              ? 'chicago-author-date'
              : /(giveninits|firstinits)(?!\s*=\s*false)/.test(preamble)
                ? 'biblatex-initials'
                : 'biblatex'
            : 'apa',
      sources: files.sources,
      language: latex.isFrench ? 'fr' : 'en',
      layout: native ? null : readLayout(setup, options, hasChapters, latex.isFrench ? 'fr' : null),
      ...native?.settings,
    },
  }
}

/** Les images dont le document a besoin, telles que le fichier les nomme. */
export const imagePaths = (source: string): string[] => [
  ...new Set([...source.matchAll(/\\includegraphics\s*(?:\[[^\]]*\])?\s*\{([^{}]+)\}/g)].map(([, path]) => path.trim())),
]
