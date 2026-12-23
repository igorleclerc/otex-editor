/** Les commandes que l'auteur définit lui-même. Elles sont remplacées par leur contenu avant de dessiner un passage. */

export interface Macro {
  /** Nombre d'arguments, celui qui peut manquer compris. */
  count: number
  /** La valeur du premier argument quand il peut manquer. */
  optional: string | null
  body: string
  /** Pour un environnement : ce qui le termine. */
  end?: string
  /** Un autre nom pour une commande de LaTeX, à ne pas remplacer de nouveau. */
  isAlias?: boolean
}

export interface Definitions {
  commands: Map<string, Macro>
  environments: Map<string, Macro>
  columns: Map<string, Macro>
  /** En hexadécimal, comme `#1a5bbe`. */
  colors: Map<string, string>
  /** Ce que réunit `\maketitle`. */
  title: Map<string, string>
}

export const noDefinitions = (): Definitions => ({
  commands: new Map(),
  environments: new Map(),
  columns: new Map(),
  colors: new Map(),
  title: new Map(),
})

const copy = (definitions: Definitions): Definitions => ({
  commands: new Map(definitions.commands),
  environments: new Map(definitions.environments),
  columns: new Map(definitions.columns),
  colors: new Map(definitions.colors),
  title: new Map(definitions.title),
})

export const withoutComments = (source: string) => source.replace(/(^|[^\\])((?:\\\\)*)%.*(?:\n[ \t]*|$)/gm, '$1$2')

/** Lit une suite d'arguments à partir d'un endroit du texte. */
class Arguments {
  constructor(
    readonly source: string,
    public position: number,
  ) {}

  #skipSpaces() {
    this.position += /^\s*/.exec(this.source.slice(this.position, this.position + 200))![0].length
  }

  /** Le contenu jusqu'au signe qui referme, qui suit celui de `position`. */
  #until(close: string): string | null {
    let depth = 0
    for (let at = this.position + 1; at < this.source.length; at++) {
      const character = this.source[at]
      if (character === '\\') at++
      else if (character === close && !depth) {
        const content = this.source.slice(this.position + 1, at)
        this.position = at + 1
        return content
      } else if (character === '{') depth++
      else if (character === '}') depth--
      if (depth < 0) return null
    }
    return null
  }

  star() {
    if (this.source[this.position] === '*') this.position++
  }

  option(): string | null {
    const from = this.position
    this.#skipSpaces()
    const found = this.source[this.position] === '[' ? this.#until(']') : null
    if (found === null) this.position = from
    return found
  }

  /** Un groupe, une commande ou un seul signe. */
  argument(): string | null {
    this.#skipSpaces()
    if (this.source[this.position] === '{') return this.#until('}')
    const [found] = /^(?:\\(?:[a-zA-Z@]+|[^])|[^}])/.exec(this.source.slice(this.position, this.position + 80)) ?? []
    if (!found) return null
    this.position += found.length
    return found
  }
}

const DEFINING =
  /^\\(newcommand|renewcommand|providecommand|DeclareRobustCommand|newenvironment|renewenvironment|def|gdef|let|newcolumntype|definecolor|colorlet|newtcolorbox|title|subtitle|author|date)(?![a-zA-Z@])/

/** Retient la définition qui commence à `at`. Renvoie sa fin, ou `null` si ce n'en est pas une que l'on sait lire. */
function define(source: string, at: number, into: Definitions): number | null {
  const [found, kind] = DEFINING.exec(source.slice(at, at + 40)) ?? []
  if (!found) return null
  const reader = new Arguments(source, at + found.length)
  const nameOf = (text: string | null) => /^\s*\\([a-zA-Z@]+|[^])\s*$/.exec(text ?? '')?.[1]
  switch (kind) {
    case 'title':
    case 'subtitle':
    case 'author':
    case 'date': {
      reader.option()
      const text = reader.argument()
      if (text === null) return null
      into.title.set(kind, text)
      return reader.position
    }
    case 'definecolor': {
      const [name, model, value] = [reader.argument(), reader.argument(), reader.argument()]
      if (name === null || model === null || value === null) return null
      const color = colorFrom(model, value)
      if (color) into.colors.set(name, color)
      return reader.position
    }
    case 'colorlet': {
      const [name, value] = [reader.argument(), reader.argument()]
      if (name === null || value === null) return null
      const color = resolveColor(value, into.colors)
      if (color) into.colors.set(name, color)
      return reader.position
    }
    case 'let': {
      const [, name, target] = /^\s*\\([a-zA-Z@]+)\s*=?\s*(\\(?:[a-zA-Z@]+|[^]))/.exec(source.slice(reader.position, reader.position + 160)) ?? []
      if (!name) return null
      const known = into.commands.get(target.slice(1))
      into.commands.set(name, known ?? { count: 0, optional: null, body: target, isAlias: true })
      return source.indexOf(target, source.indexOf(name, reader.position) + name.length) + target.length
    }
    case 'def':
    case 'gdef': {
      const [head = '', name, parameters] = /^\s*\\([a-zA-Z@]+)((?:#\d)*)(?=\{)/.exec(source.slice(reader.position, reader.position + 160)) ?? []
      if (!name) return null
      reader.position += head.length
      const body = reader.argument()
      if (body === null) return null
      into.commands.set(name, { count: parameters.length / 2, optional: null, body })
      return reader.position
    }
  }
  reader.star()
  const first = reader.argument()
  const count = Number(reader.option() ?? 0)
  const optional = reader.option()
  const body = reader.argument()
  if (first === null || body === null || !(count >= 0 && count <= 9)) return null
  const macro = { count, optional, body }
  if (kind === 'newcolumntype') into.columns.set(first.trim(), macro)
  else if (kind === 'newtcolorbox') into.environments.set(first.trim(), { ...macro, body: `\\begin{tcolorbox}[${body}]`, end: '\\end{tcolorbox}' })
  else if (kind.endsWith('environment')) {
    const end = reader.argument()
    if (end === null) return null
    into.environments.set(first.trim(), { ...macro, end })
  } else {
    const name = nameOf(first)
    if (!name) return null
    if (kind !== 'providecommand' || !into.commands.has(name)) into.commands.set(name, macro)
  }
  return reader.position
}

/** Les définitions d'un préambule. */
export function readDefinitions(preamble: string): Definitions {
  const source = withoutComments(preamble)
  const definitions = noDefinitions()
  for (let at = source.indexOf('\\'); at >= 0; ) {
    const end = define(source, at, definitions)
    at = source.indexOf('\\', end ?? at + (source[at + 1] === '\\' ? 2 : 1))
  }
  return definitions
}

const MOST_EXPANSIONS = 3000
const LONGEST = 300_000

/** Une commande ne doit pas se coller au texte qui la suit. */
const glue = (before: string, after: string) => (/\\[a-zA-Z@]+$/.test(before) && /^[a-zA-Z@]/.test(after) ? ' ' : '')

/** Remplace les commandes de l'auteur par leur contenu. Lève une erreur si elles n'en finissent pas. */
export function expand(latex: string, outer: Definitions): { latex: string; definitions: Definitions } {
  const definitions = copy(outer)
  let source = latex
  let position = 0
  let expansions = 0
  /** Les fins des environnements ouverts. */
  const open: { name: string; end: string }[] = []
  const replace = (start: number, end: number, body: string) => {
    if (++expansions > MOST_EXPANSIONS || source.length + body.length > LONGEST) throw new RangeError('Une commande se contient elle-même.')
    source = source.slice(0, start) + body + glue(body, source.slice(end, end + 1)) + source.slice(end)
  }
  const fill = (macro: Macro, reader: Arguments): string | null => {
    const values: string[] = []
    if (macro.optional !== null) values.push(reader.option() ?? macro.optional)
    while (values.length < macro.count) {
      const value = reader.argument()
      if (value === null) return null
      values.push(value)
    }
    return macro.body.replace(/(\\[a-zA-Z@]+)?#(\d)/g, (_, command = '', index) => {
      const value = values[Number(index) - 1] ?? ''
      return command + glue(command, value) + value
    })
  }

  while (position < source.length) {
    const character = source[position]
    if (character === '%') {
      const end = source.indexOf('\n', position)
      position = end < 0 ? source.length : end
      continue
    }
    if (character !== '\\') {
      position++
      continue
    }
    const [found, name] = /^\\([a-zA-Z@]+|[^]?)/.exec(source.slice(position, position + 80))!
    const after = position + found.length
    if (name === 'begin' || name === 'end') {
      const reader = new Arguments(source, after)
      const environment = reader.argument() ?? ''
      const macro = definitions.environments.get(environment)
      if (name === 'end' && open.at(-1)?.name === environment) replace(position, reader.position, open.pop()!.end)
      else if (name === 'begin' && macro) {
        const body = fill(macro, reader)
        if (body === null) {
          position = after
          continue
        }
        // La fin de l'environnement peut reprendre ses arguments : trop rare pour être suivi.
        open.push({ name: environment, end: macro.end ?? '' })
        replace(position, reader.position, body)
      } else if (name === 'begin' && /^(verbatim|Verbatim|lstlisting|minted|comment|tikzpicture)\*?$/.test(environment)) {
        const end = source.indexOf(`\\end{${environment}}`, position)
        position = end < 0 ? source.length : end + environment.length + 6
      } else position = reader.position
      continue
    }
    const stretch = /^\\renewcommand\s*\{?\\arraystretch\}?\s*\{([\d.]+)\}/.exec(source.slice(position, position + 80))
    if (stretch) {
      replace(position, position + stretch[0].length, `\\arraystretch=${stretch[1]}\\relax `)
      position = after
      continue
    }
    const defined = define(source, position, definitions)
    if (defined !== null) {
      source = source.slice(0, position) + source.slice(defined)
      continue
    }
    const macro = definitions.commands.get(name)
    if (!macro) {
      position = after
      continue
    }
    const reader = new Arguments(source, after)
    const body = fill(macro, reader)
    if (body === null) {
      position = after
      continue
    }
    // LaTeX avale les espaces qui suivent un nom fait de lettres.
    if (!macro.count && /[a-zA-Z@]$/.test(name)) reader.position += /^[ \t]*\n?[ \t]*(?!\n)/.exec(source.slice(reader.position, reader.position + 200))![0].length
    const start = position
    replace(start, reader.position, body)
    if (macro.isAlias) position = start + body.length
  }
  return { latex: source, definitions }
}

const COLORS: Record<string, string> = {
  black: '#000000',
  white: '#ffffff',
  red: '#ff0000',
  green: '#00ff00',
  blue: '#0000ff',
  cyan: '#00ffff',
  magenta: '#ff00ff',
  yellow: '#ffff00',
  gray: '#808080',
  darkgray: '#404040',
  lightgray: '#bfbfbf',
  brown: '#bf8040',
  lime: '#bfff00',
  olive: '#808000',
  orange: '#ff8000',
  pink: '#ffbfbf',
  purple: '#bf0040',
  teal: '#008080',
  violet: '#800080',
}

const toHex = (parts: number[]) => `#${parts.map((part) => Math.round(Math.min(1, Math.max(0, part)) * 255).toString(16).padStart(2, '0')).join('')}`

export function colorFrom(model: string, value: string): string | null {
  if (model.trim() === 'HTML') return /^\s*[\da-f]{6}\s*$/i.test(value) ? `#${value.trim().toLowerCase()}` : null
  const parts = value.split(',').map(Number)
  if (parts.some(Number.isNaN)) return null
  switch (model.trim()) {
    case 'rgb':
      return parts.length === 3 ? toHex(parts) : null
    case 'RGB':
      return parts.length === 3 ? toHex(parts.map((part) => part / 255)) : null
    case 'gray':
      return parts.length === 1 ? toHex([parts[0], parts[0], parts[0]]) : null
    case 'cmyk':
      return parts.length === 4 ? toHex(parts.slice(0, 3).map((part) => 1 - Math.min(1, part + parts[3]))) : null
  }
  return null
}

/** Une couleur telle que l'écrit xcolor : « blue », « blue!10 » ou « blue!10!black ». */
export function resolveColor(expression: string, known: ReadonlyMap<string, string>): string | null {
  const [first, ...rest] = expression.trim().split('!')
  const named = (name: string) => known.get(name) ?? (Object.hasOwn(COLORS, name) ? COLORS[name] : null)
  const channels = (hex: string) => [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16) / 255)
  let color = named(first)
  for (let index = 0; index < rest.length && color; index += 2) {
    const share = Number(rest[index]) / 100
    const other = named(rest[index + 1] || 'white')
    if (!other || Number.isNaN(share)) return null
    const [a, b] = [channels(color), channels(other)]
    color = toHex(a.map((part, channel) => part * share + b[channel] * (1 - share)))
  }
  return color
}
