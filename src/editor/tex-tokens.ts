import { t } from '../i18n/index.svelte'

/** Découpe un fichier LaTeX. Chaque morceau garde sa place : il peut être recopié à l'identique. */

interface Range {
  start: number
  end: number
}

export type TexNode = Range &
  (
    | { type: 'text'; value: string }
    | { type: 'space' }
    /** Une ligne vide : la fin d'un paragraphe. */
    | { type: 'parbreak' }
    | { type: 'comment' }
    /** Ses arguments sont les morceaux suivants : seul l'appelant sait combien elle en prend. */
    | { type: 'command'; name: string }
    | { type: 'group'; children: TexNode[] }
    | { type: 'environment'; name: string; children: TexNode[]; bodyStart: number; bodyEnd: number }
    | { type: 'math'; display: boolean; latex: string }
    | { type: 'verbatim' }
  )

export class TexError extends Error {}

/** Leur contenu n'est pas du LaTeX à lire. */
const VERBATIM = /^(verbatim|Verbatim|lstlisting|minted|comment|filecontents|tikzpicture|alltt)\*?$/
const MATH = /^(math|displaymath|equation|align|alignat|flalign|gather|multline|eqnarray)\*?$/

export function tokenize(source: string, from = 0, to = source.length): TexNode[] {
  let position = from

  const fail = (message: string, at: number): never => {
    throw new TexError(`${message} (${t('ligne {line}', { line: source.slice(0, at).split('\n').length })})`)
  }
  /** Avance jusqu'après `mark` et renvoie ce qui précède. */
  const until = (mark: string, start: number) => {
    const at = source.indexOf(mark, position)
    if (at < 0 || at >= to) return fail(t('« {mark} » manque', { mark }), start)
    const content = source.slice(position, at)
    position = at + mark.length
    return content
  }
  /** Comme `until`, sans s'arrêter sur un signe précédé de « \ ». */
  const math = (mark: string, start: number) => {
    const from = position
    while (position < to && !source.startsWith(mark, position)) position += source[position] === '\\' ? 2 : 1
    if (position >= to) return fail(t('« {mark} » manque', { mark }), start)
    const content = source.slice(from, position)
    position += mark.length
    return content
  }

  const readCommand = (start: number): TexNode | 'end' => {
    const name = /^(?:[a-zA-Z@]+|[^])/.exec(source.slice(start + 1, start + 80))?.[0]
    if (!name) return fail(t('« \\ » est seul'), start)
    position = start + 1 + name.length
    if (name === '(' || name === '[') {
      const latex = math(name === '(' ? '\\)' : '\\]', start)
      return { type: 'math', display: name === '[', latex, start, end: position }
    }
    if (name === 'verb' || name === 'lstinline') {
      if (source[position] === '*') position++
      const mark = source[position++]
      until(mark === '{' ? '}' : mark, start)
      return { type: 'verbatim', start, end: position }
    }
    if (name === 'end') return 'end'
    if (name !== 'begin') {
      return { type: 'command', name, start, end: position }
    }
    const environment = /^\s*\{([^{}]*)\}/.exec(source.slice(position, position + 100))
    if (!environment) return fail(t('« \\begin » sans nom'), start)
    const [opening, environmentName] = environment
    position += opening.length
    const bodyStart = position
    const closing = `\\end{${environmentName}}`
    if (VERBATIM.test(environmentName)) {
      until(closing, start)
      return { type: 'verbatim', start, end: position }
    }
    if (MATH.test(environmentName)) {
      const latex = until(closing, start)
      return { type: 'environment', name: environmentName, children: [], bodyStart, bodyEnd: bodyStart + latex.length, start, end: position }
    }
    const children = read(closing, start)
    return { type: 'environment', name: environmentName, children, bodyStart, bodyEnd: position - closing.length, start, end: position }
  }

  /** Lit jusqu'à `closing`, ou jusqu'à la fin si `closing` est absent. */
  const read = (closing: string | null, opened: number): TexNode[] => {
    const nodes: TexNode[] = []
    while (position < to) {
      const start = position
      const character = source[position]
      if (closing && source.startsWith(closing, position)) {
        position += closing.length
        return nodes
      }
      if (/\s/.test(character)) {
        while (position < to && /\s/.test(source[position])) position++
        const isBreak = source.slice(start, position).split('\n').length > 2
        nodes.push({ type: isBreak ? 'parbreak' : 'space', start, end: position })
      } else if (character === '%') {
        const end = source.indexOf('\n', position)
        position = end < 0 || end >= to ? to : end + 1
        // LaTeX ignore aussi le retrait de la ligne suivante.
        while (position < to && /[ \t]/.test(source[position])) position++
        nodes.push({ type: 'comment', start, end: position })
      } else if (character === '{') {
        position++
        const children = read('}', start)
        nodes.push({ type: 'group', children, start, end: position })
      } else if (character === '}') {
        fail(t('Une accolade est fermée sans avoir été ouverte'), start)
      } else if (character === '$') {
        const mark = source.startsWith('$$', position) ? '$$' : '$'
        position += mark.length
        const latex = math(mark, start)
        nodes.push({ type: 'math', display: mark === '$$', latex, start, end: position })
      } else if (character === '\\') {
        const node = readCommand(start)
        if (node === 'end') return fail(t('« \\end » ne correspond à aucun « \\begin »'), start)
        nodes.push(node)
      } else if ('[]&~#^_*'.includes(character)) {
        position++
        nodes.push({ type: 'text', value: character, start, end: position })
      } else {
        while (position < to && !/[\s%{}$\\[\]&~#^_*]/.test(source[position])) position++
        nodes.push({ type: 'text', value: source.slice(start, position), start, end: position })
      }
    }
    if (closing) return fail(closing === '}' ? t("Une accolade n'est pas refermée") : t('« {mark} » manque', { mark: closing }), opened)
    return nodes
  }

  return read(null, from)
}
