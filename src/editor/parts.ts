import type { Node } from 'prosemirror-model'
import { schema } from './schema'
import { TexError, tokenize } from './tex-tokens'

/**
 * Les documents longs ont souvent un fichier par chapitre, réunis par `\input` ou `\include`. L'éditeur les
 * lit comme un seul texte : à la place de la commande, le contenu du fichier entre deux repères. À
 * l'enregistrement, chaque morceau retourne dans son fichier.
 */
export interface Part {
  /** Le fichier, à partir du dossier du document. */
  path: string
  /** La commande qui le cite, telle que l'auteur l'a écrite. */
  command: string
  /** Le contenu du fichier à l'ouverture. */
  contents: string
}

export interface PartFile {
  path: string
  contents: string
}

/** Lit des fichiers du dossier. `null` pour un fichier absent, ou qu'il ne faudrait pas modifier. */
type ReadParts = (paths: string[]) => Promise<(string | null)[]>

const EDGE = /\\otex(part|end)\{(\d+)\}/g
/** Suivi dans le fichier de secours des fichiers réunis. */
const SAVED = '\n%otex-parts:'

/** Le début et la fin du texte, entre `\begin{document}` et `\end{document}`. */
export function bodyOf(source: string): { start: number; end: number } | null {
  // Un commentaire peut citer `\begin{document}`.
  const begin = /^[^%\n]*?\\begin\{document\}/m.exec(source)
  if (!begin) return null
  const start = begin.index + begin[0].length
  const ending = /^(?:[^%\\\n]|\\(?!end\{document\}).)*(?=\\end\{document\})/m.exec(source.slice(start))
  const last = source.lastIndexOf('\\end{document}')
  return { start, end: ending ? start + ending.index + ending[0].length : last > start ? last : source.length }
}

interface Citation {
  path: string
  start: number
  end: number
}

/** Les fichiers cités entre deux paragraphes. Dans une figure ou au milieu d'une phrase, la commande reste telle quelle. */
function citations(source: string, start: number, end: number): Citation[] {
  const items = tokenize(source, start, end)
  return items.flatMap((item, index) => {
    if (item.type !== 'command' || !/^(input|include)$/.test(item.name)) return []
    const argument = items[index + 1]
    if (argument?.type !== 'group') return []
    const name = source.slice(argument.start + 1, argument.end - 1).trim()
    const after = source.slice(argument.end, end).split('\n', 1)[0]
    if (!name || /[\\#%{}]/.test(name) || !/^\s*($|[%\\])/.test(after)) return []
    return [{ path: /\.tex$/i.test(name) ? name : `${name}.tex`, start: item.start, end: argument.end }]
  })
}

/** Un fichier qui s'arrête avant sa fin, ou qui est lui-même un document, ne peut pas être montré à la suite des autres. */
const isWhole = (contents: string) => !/\\(endinput|begin\{document\}|otexpart|otexend)/.test(contents)

/** Remplace les commandes qui citent un fichier par son contenu. */
export async function joinParts(source: string, read: ReadParts): Promise<{ source: string; parts: Part[] }> {
  const saved = source.lastIndexOf(SAVED)
  if (saved >= 0) return { source: source.slice(0, saved), parts: JSON.parse(source.slice(saved + SAVED.length)) }

  const parts: Part[] = []
  const body = bodyOf(source)
  // `\includeonly` laisse des chapitres de côté : le document ne serait plus celui du PDF.
  if (!body || /\\otex(part|end)\b/.test(source) || /^[^%\n]*\\includeonly\b/m.test(source.slice(0, body.start))) return { source, parts }

  const join = async (text: string, start: number, end: number): Promise<string> => {
    const cited = citations(text, start, end).filter(({ path }, index, all) => {
      // Un fichier cité deux fois ne pourrait pas être modifié à deux endroits.
      return !parts.some((part) => part.path === path) && all.findIndex((other) => other.path === path) === index
    })
    if (!cited.length) return text
    const contents = await read(cited.map(({ path }) => path))
    let result = ''
    let last = 0
    for (const [index, { path, start, end }] of cited.entries()) {
      const content = contents[index]
      if (content === null || !isWhole(content) || parts.some((part) => part.path === path)) continue
      const number = parts.length
      parts.push({ path, command: text.slice(start, end), contents: content })
      let joined: string
      try {
        joined = await join(content, 0, content.length)
      } catch (error) {
        if (!(error instanceof TexError)) throw error
        // Une accolade ou un environnement ouvert dans un fichier se ferme dans un autre.
        parts.length = number
        continue
      }
      // Sans retour à la ligne, un commentaire à la fin du fichier cacherait le repère.
      result += `${text.slice(last, start)}\\otexpart{${number}}${joined}${joined.endsWith('\n') ? '' : '\n'}\\otexend{${number}}`
      last = end
    }
    return result + text.slice(last)
  }
  return { source: await join(source, body.start, body.end), parts }
}

/** Le contenu d'un fichier après les modifications. */
function contentsOf(text: string, { contents }: Part): string {
  if (text === contents || text === `${contents}\n`) return contents
  // Un paragraphe récrit au bord du fichier ne change pas les lignes vides qui l'entourent.
  const start = /^(\s*\n)?/.exec(contents)![0]
  const end = /\S(\s*\n\s*)$/.exec(contents)?.[1] ?? '\n'
  return `${start}${text.replace(/^(\s*\n)?/, '').trimEnd()}${end}`
}

/** Sépare le texte réuni. Un fichier dont l'auteur a retiré tout le passage n'est plus cité, mais il n'est pas effacé. */
export function splitParts(source: string, parts: readonly Part[]): { source: string; files: PartFile[] } {
  const files: PartFile[] = []
  const open: { number: number; text: string }[] = []
  let text = ''
  let last = 0
  for (const { index, 0: edge, 1: side, 2: digits } of source.matchAll(EDGE)) {
    const number = Number(digits)
    text += source.slice(last, index)
    last = index + edge.length
    if (side === 'part') {
      open.push({ number, text })
      text = ''
      continue
    }
    const opened = open.pop()
    if (opened?.number !== number || !parts[number]) throw new Error("Les fichiers du document se chevauchent : il n'a pas été enregistré.")
    files.push({ path: parts[number].path, contents: contentsOf(text, parts[number]) })
    text = opened.text + parts[number].command
  }
  if (open.length) throw new Error("Les fichiers du document se chevauchent : il n'a pas été enregistré.")
  return { source: text + source.slice(last), files }
}

/** Un seul fichier, pour le PDF : il doit contenir ce qui n'est pas encore enregistré. */
export const flattenParts = (source: string, parts: readonly Part[]): string =>
  source.replace(EDGE, (_, _side, number) => (parts[Number(number)]?.command.startsWith('\\include') ? '\\clearpage{}' : ''))

/** Pour la copie de secours, qui n'a qu'un fichier. */
export const keepParts = (source: string, parts: readonly Part[]): string =>
  parts.length ? `${source}${SAVED}${JSON.stringify(parts)}` : source

/** Le début ou la fin d'un fichier, d'après son repère. */
export function edgeNode(name: string, number: number, parts: readonly Part[]): Node | null {
  const part = parts[number]
  if (!part) return null
  return schema.nodes.part_edge.create({ number, path: part.path, isStart: name === 'otexpart', isInclude: part.command.startsWith('\\include') })
}

/** Vrai si chaque fichier ouvert se ferme, une seule fois : sinon, on ne saurait plus où enregistrer le texte. */
export function hasWholeParts(doc: Node): boolean {
  const seen = new Set<number>()
  const open: number[] = []
  for (const { type, attrs } of doc.children) {
    if (type !== schema.nodes.part_edge) continue
    if (!attrs.isStart) {
      if (open.pop() !== attrs.number) return false
    } else if (seen.has(attrs.number)) return false
    else {
      seen.add(attrs.number)
      open.push(attrs.number)
    }
  }
  return !open.length
}

/** Il faut pouvoir écrire dans un fichier vide. */
export function fillEmptyParts(blocks: Node[]): Node[] {
  const { part_edge, paragraph } = schema.nodes
  return blocks.flatMap((node, index) => {
    const next = blocks[index + 1]
    const isEmpty = node.type === part_edge && node.attrs.isStart && next?.type === part_edge && next.attrs.number === node.attrs.number
    return isEmpty ? [node, paragraph.create()] : [node]
  })
}
