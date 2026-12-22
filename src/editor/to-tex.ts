import type { Mark, Node } from 'prosemirror-model'
import { ReplaceAroundStep, ReplaceStep, type Step, AddMarkStep, DocAttrStep, AttrStep } from 'prosemirror-transform'
import type { TexDocument } from './from-tex'
import { IMAGE_SOURCE } from './image'
import { escapeLatex, linkTarget } from './latex'
import type { CitedItem } from './references'
import { schema, type SideAlign } from './schema'
import { describe, targetsById, type Targets } from './targets'
import { columnShares } from './table-layout'

const { nodes, marks } = schema

/** Une image à enregistrer à côté du fichier. */
export interface NewImage {
  path: string
  /** Contenu du fichier, en base64. */
  data: string
}

/** Un fichier `.tex` ouvert : ce que l'auteur n'a pas touché y sera recopié à l'identique. */
export interface TexFile extends TexDocument {
  source: string
  /** Le chemin que le fichier donne à chaque image, d'après son contenu. */
  images: ReadonlyMap<string, string>
}

const COMMANDS: Record<string, string> = {
  strong: 'textbf',
  em: 'emph',
  underline: 'underline',
  superscript: 'textsuperscript',
  subscript: 'textsubscript',
  small_caps: 'textsc',
}

const QUOTES: Record<string, string> = { '’': "'", '‘': '`', '“': '``', '”': "''", '–': '--', '—': '---', '…': '\\dots{}' }

/** Le texte tel qu'un auteur l'écrirait, compris par toutes les versions de LaTeX. */
const escapeText = (text: string) =>
  escapeLatex(text)
    .replaceAll('\\textquotedbl{}', '"')
    .replace(/[’‘“”–—…]/g, (character) => QUOTES[character])

/** Deux images différentes n'ont pas le même nom : rien n'est remplacé dans le dossier de l'auteur. */
function fingerprint(data: string): string {
  let [low, high] = [0x811c9dc5, 0x1000193]
  for (let index = 0; index < data.length; index++) {
    low = Math.imul(low ^ data.charCodeAt(index), 0x01000193)
    high = Math.imul(high ^ data.charCodeAt(index), 0x5bd1e995)
  }
  return [low, high].map((part) => (part >>> 0).toString(16).padStart(8, '0')).join('')
}

class TexWriter {
  readonly #file: TexFile
  readonly #targets: Targets
  readonly #headings: string[]
  /** La commande de citation que l'auteur emploie déjà. */
  readonly #cite: string
  /** Celle qui cite l'auteur dans la phrase. */
  readonly #citeInText: string
  readonly images: NewImage[] = []
  readonly #paths: Map<string, string>

  constructor(file: TexFile, doc: Node) {
    this.#file = file
    this.#targets = targetsById(doc)
    this.#headings = doc.attrs.hasChapters ? ['chapter', 'section', 'subsection'] : ['section', 'subsection', 'subsubsection']
    this.#cite = /\\(autocite|parencite|citep)\b/.exec(file.source)?.[1] ?? 'cite'
    this.#citeInText = /\{biblatex\}/.test(file.source) ? 'textcite' : 'citet'
    this.#paths = new Map(file.images)
  }

  #labelName(id: string) {
    return this.#file.labels.get(id) ?? this.#targets.get(id)?.label ?? id
  }
  #label({ attrs: { id } }: Node) {
    return id ? `\\label{${this.#labelName(id)}}` : ''
  }

  #imagePath(src: string): string {
    let path = this.#paths.get(src)
    if (!path) {
      const [, type, data] = IMAGE_SOURCE.exec(src)!
      path = `images/otex-${fingerprint(data)}.${type === 'png' ? 'png' : 'jpg'}`
      this.#paths.set(src, path)
      this.images.push({ path, data })
    }
    return path
  }

  #inlineNode(node: Node): string {
    const { attrs } = node
    switch (node.type) {
      case nodes.latex_inline:
        return attrs.latex
      case nodes.inline_equation:
        return `$${attrs.latex}$`
      case nodes.hard_break:
        return '\\\\\n'
      case nodes.footnote:
        return `\\footnote{${this.inline(node)}}`
      case nodes.citation: {
        const items = attrs.items as CitedItem[]
        // Une page porte sur une seule source.
        const groups = items.some(({ page, prose }) => page || prose) ? items.map((item) => [item]) : [items]
        return groups
          .map((group) => `\\${group[0].prose ? this.#citeInText : this.#cite}${group[0].page ? `[p.~${escapeText(group[0].page)}]` : ''}{${group.map(({ key }) => key).join(',')}}`)
          .join(' ')
      }
      case nodes.cross_reference: {
        const target = this.#targets.get(attrs.target)
        const name = this.#labelName(attrs.target)
        const shown = describe(target, attrs.form)
        if (shown?.shows === 'title') return this.inline(shown.title)
        const word = shown?.word ? `${shown.word}~` : ''
        const command = attrs.form === 'page' ? 'pageref' : 'ref'
        return target?.kind === 'equation' && command === 'ref' ? `${word}(\\ref{${name}})` : `${word}\\${command}{${name}}`
      }
    }
    throw new Error(`Élément sans équivalent LaTeX : ${node.type.name}`)
  }

  #mark(text: string, mark: Mark): string {
    if (mark.type === marks.link) return `\\href{${linkTarget(mark.attrs.href)}}{${text}}`
    if (mark.type === marks.font_size) {
      const size = Number(mark.attrs.size.toFixed(2))
      return `{\\fontsize{${size}}{${Number((size * 1.2).toFixed(2))}}\\selectfont ${text}}`
    }
    return mark.type.name in COMMANDS ? `\\${COMMANDS[mark.type.name]}{${text}}` : text
  }

  inline(node: Node): string {
    let result = ''
    /** Les morceaux voisins de même mise en forme partagent leur commande. */
    const write = (children: readonly Node[], depth: number): string => {
      let text = ''
      for (let index = 0; index < children.length; ) {
        const child = children[index]
        const mark = child.marks[depth]
        if (!mark) {
          text += child.isText ? escapeText(child.text!) : this.#inlineNode(child)
          index++
          continue
        }
        let end = index + 1
        while (end < children.length && children[end].marks[depth]?.eq(mark)) end++
        text += this.#mark(write(children.slice(index, end), depth + 1), mark)
        index = end
      }
      return text
    }
    result = write(node.children, 0)
    // LaTeX prendrait un « [ » ou une « * » après « \\ » pour une option.
    return result.replace(/\\\\\n(?=[[*])/g, '\\\\{}\n').trim()
  }

  block(node: Node): string {
    const { attrs } = node
    switch (node.type) {
      case nodes.latex_block:
        return node.textContent
      case nodes.paragraph: {
        const text = this.inline(node)
        if (attrs.align === 'justify' || !text) return text
        const environment = attrs.align === 'center' ? 'center' : 'flushleft'
        return `\\begin{${environment}}\n${text}\n\\end{${environment}}`
      }
      case nodes.heading:
        return `\\${this.#headings[attrs.level - 1]}${attrs.numbered ? '' : '*'}{${this.inline(node)}}${this.#label(node)}`
      case nodes.page_break:
        return '\\newpage'
      case nodes.contents:
        return `\\${{ headings: 'tableofcontents', figures: 'listoffigures', tables: 'listoftables' }[attrs.kind as string]}`
      case nodes.equation: {
        const aligned = /^\\begin\{(align|gather)ed\}(.*)\\end\{\1ed\}$/s.exec(attrs.latex)
        if (aligned && !attrs.numbered) return `\\begin{${aligned[1]}*}\n${aligned[2].trim()}\n\\end{${aligned[1]}*}${this.#label(node)}`
        return attrs.numbered
          ? `\\begin{equation}${this.#label(node)}\n${attrs.latex}\n\\end{equation}`
          : `\\[ ${attrs.latex} \\]`
      }
      case nodes.bibliography:
        return /^[^%\n]*?(\\(?:printbibliography(?:\[[^\]]*\])?|bibliography\{[^{}]*\}))/m.exec(this.#file.source)?.[1] ?? '\\printbibliography'
      case nodes.blockquote:
        return `\\begin{quote}\n${this.#blocks(node)}\n\\end{quote}`
      case nodes.bullet_list:
      case nodes.ordered_list: {
        const environment = node.type === nodes.bullet_list ? 'itemize' : 'enumerate'
        const items = node.children.map((item) => {
          const text = this.#blocks(item)
          return `  \\item ${text.startsWith('[') ? '{}' : ''}${text.replaceAll('\n', '\n  ')}`
        })
        return `\\begin{${environment}}\n${items.join('\n')}\n\\end{${environment}}`
      }
      case nodes.figure:
        return `\\begin{figure}[htbp]\n${this.#figure(node)}\n\\end{figure}`
      case nodes.figure_row: {
        const width = (0.98 / node.childCount - 0.01).toFixed(2)
        const columns = node.children.map(
          (figure) => `  \\begin{minipage}[t]{${width}\\textwidth}\n${this.#figure(figure, true)}\n  \\end{minipage}`,
        )
        return `\\begin{figure}[htbp]\n${columns.join('\\hfill\n')}\n\\end{figure}`
      }
      case nodes.table_figure:
        return this.#table(node)
    }
    throw new Error(`Élément sans équivalent LaTeX : ${node.type.name}`)
  }

  #blocks(parent: Node): string {
    return parent.children.map((node) => this.block(node)).join('\n\n')
  }

  #caption(node: Node): string[] {
    const text = this.inline(node.firstChild!)
    // Sans légende, LaTeX ne donnerait pas de numéro à la cible.
    if (!text && !node.attrs.numbered) return []
    return [`  \\caption${node.attrs.numbered ? '' : '*'}{${text}}${this.#label(node)}`]
  }

  #figure(node: Node, isColumn = false): string {
    const align = { left: 'raggedright', center: 'centering', right: 'raggedleft' }[node.attrs.align as SideAlign]
    const width = isColumn ? '\\linewidth' : `${node.attrs.width / 100}\\textwidth`
    return [
      `  \\${align}`,
      `  \\includegraphics[width=${width}]{${this.#imagePath(node.attrs.src)}}`,
      ...this.#caption(node),
    ].join('\n')
  }

  #table(node: Node): string {
    const table = node.lastChild!
    const { borders, header, width } = node.attrs
    const first = table.firstChild!
    const isWide =
      first.children.some((cell) => cell.attrs.colwidth) ||
      table.children.some((row) => row.textContent.length > 80)
    // L'espace entre les colonnes s'ajoute à leur largeur.
    const room = Math.max(0.1, width / 100 - 0.03 * first.childCount)
    const columns = isWide
      ? columnShares(table).map((share) => `p{${(share * room).toFixed(3)}\\textwidth}`)
      : first.children.map((cell) => (cell.attrs.align as string)[0])
    const side = borders === 'grid' ? '|' : ''
    const rule = borders === 'none' ? '' : '    \\hline\n'
    const rows = table.children.map((row, index) => {
      const cells = row.children.map((cell) => {
        const align = isWide ? { left: '', center: '\\centering ', right: '\\raggedleft ' }[cell.attrs.align as SideAlign] : ''
        const text = this.inline(cell)
        // Dans une cellule étroite, « \\ » passerait à la ligne suivante du tableau.
        return align ? `${align}\\arraybackslash ${text}` : text
      })
      const line = borders === 'grid' || (header && index === 0) ? rule : ''
      return `    ${cells.join(' & ')} \\\\\n${line}`
    })
    const tabular = `\\begin{tabular}{${side}${columns.join(side)}${side}}\n${rule}${rows.join('')}${borders === 'rules' ? rule : ''}  \\end{tabular}`
    const caption = this.#caption(node)
    if (!caption.length) return tabular.replace(/^ {2}(\\end\{tabular\})$/m, '$1')
    return ['\\begin{table}[htbp]', '  \\centering', ...caption, `  ${tabular}`, '\\end{table}'].join('\n')
  }
}

/** Les extensions dont dépend ce que l'éditeur écrit. */
const PACKAGES: [name: string, use: RegExp, alternatives: RegExp][] = [
  ['graphicx', /\\includegraphics/, /graphicx?|beamer/],
  ['amsmath', /\\begin\{(align|gather)\*\}|\\(text|dfrac|tfrac|binom|operatorname|boldsymbol)\b|\\begin\{[pbvBV]?matrix\}|\\begin\{(cases|aligned|gathered)\}/, /amsmath|mathtools|beamer/],
  ['amssymb', /\\(mathbb|mathfrak|leqslant|geqslant|varnothing|nexists|therefore|because)\b/, /amssymb/],
  ['hyperref', /\\href/, /hyperref|beamer/],
  ['caption', /\\caption\*/, /\bcaption\b|memoir|KOMA|scr/],
  ['array', /\\arraybackslash/, /\barray\b|tabularx|booktabs/],
]

/** Le fichier `.tex` avec les modifications de l'auteur, et les images qu'il faut lui joindre. */
export function writeTex(doc: Node, file: TexFile): { source: string; images: NewImage[] } {
  const writer = new TexWriter(file, doc)
  const { source, blocks, bodyStart, bodyEnd } = file
  const ranks = new Map(blocks.map(({ node }, rank) => [node, rank]))
  // Une ligne vide en fin de document ne sert qu'à écrire à la suite.
  const children = [...doc.children]
  while (children.length && children.at(-1)!.type === nodes.paragraph && !children.at(-1)!.childCount) children.pop()

  /** Le passage d'origine de chaque élément. Modifié sur place, il garde ses voisins : `isNew` distingue son texte. */
  const entries = children.map((node) => ({ node, rank: ranks.get(node) ?? -1, isNew: !ranks.has(node) }))
  for (let index = 0; index < entries.length; index++) {
    if (entries[index].rank >= 0) continue
    let end = index
    while (end < entries.length && entries[end].rank < 0) end++
    const before = index ? entries[index - 1].rank : -1
    const after = end < entries.length ? entries[end].rank : blocks.length
    if (after - before - 1 === end - index) {
      for (let offset = 0; index + offset < end; offset++) {
        const rank = before + 1 + offset
        if (blocks[rank].node.type === entries[index + offset].node.type) entries[index + offset].rank = rank
      }
    }
    index = end
  }

  let result = ''
  let written = ''
  let last = -1
  entries.forEach(({ node, rank, isNew }, index) => {
    const original = rank >= 0 ? blocks[rank] : null
    const text = isNew ? writer.block(node) : source.slice(original!.start, original!.end)
    if (isNew) written += `${text}\n`
    const follows = original && rank === last + 1 && (index > 0 || rank === 0)
    const before = original ? source.slice(rank ? blocks[rank - 1].end : bodyStart, original.start) : ''
    // Un commentaire accompagne ce qu'il précède, même déplacé.
    let gap = follows ? before : index ? '\n\n' : '\n'
    if (!follows && before.includes('%')) gap = /\n\s*\n/.test(before) ? before : `${before}\n`
    if (index && (isNew || entries[index - 1].isNew) && !gap.includes('\n')) gap = '\n'
    // Une ligne sautée dans l'éditeur n'écrit rien.
    result += (text ? gap : '') + text
    last = rank
  })
  const isTail = last === blocks.length - 1 && last >= 0
  let tail = isTail ? source.slice(blocks[last].end, bodyEnd) : '\n'
  if (entries.at(-1)?.isNew && !tail.includes('\n')) tail = '\n'

  const begin = '\\begin{document}'
  const preamble = source.slice(0, bodyStart - begin.length)
  const missing = PACKAGES.filter(([, use, alternatives]) => use.test(written) && !alternatives.test(preamble))
  const added = missing.map(([name]) => `\\usepackage{${name}}\n`).join('')
  const separator = added && !/(^|\n)$/.test(preamble) ? '\n' : ''
  return {
    source: `${preamble}${separator}${added}${begin}${result}${tail}${source.slice(bodyEnd)}`,
    images: writer.images,
  }
}

/** Pourquoi cette modification ne pourrait pas s'écrire dans un fichier `.tex`, ou `null`. */
export function texRefusal(steps: readonly Step[]): string | null {
  for (const step of steps) {
    if (step instanceof DocAttrStep) {
      return step.attr === 'sources'
        ? 'Les sources de ce document viennent de son fichier .bib : modifiez-les dans ce fichier.'
        : 'Dans un fichier .tex, ce réglage se trouve au début du fichier, avant « \\begin{document} ». OTex ne le modifie pas encore.'
    }
    if (step instanceof AttrStep) continue
    let refusal = step instanceof AddMarkStep && step.mark.type === marks.font_family
    if (step instanceof ReplaceStep || step instanceof ReplaceAroundStep) {
      step.slice.content.descendants((node) => {
        refusal ||= node.marks.some((mark) => mark.type === marks.font_family)
      })
    }
    if (refusal) return 'Un fichier .tex choisit ses polices par ses propres commandes : OTex ne les modifie pas encore.'
  }
  return null
}
