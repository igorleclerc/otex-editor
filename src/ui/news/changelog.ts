/** Un morceau de ligne : du texte simple, en gras, du code, ou un raccourci comme « Ctrl+P ». */
export interface Piece {
  kind: 'plain' | 'strong' | 'code' | 'keys'
  text: string
}
export interface Group {
  /** Le sous-titre au-dessus de la liste, s'il y en a un. */
  title: string
  changes: Piece[][]
}
export interface Release {
  version: string
  groups: Group[]
}

const KEY = String.raw`<kbd>[^<]*<\/kbd>`
const PIECE = new RegExp(String.raw`\*\*(.+?)\*\*|\`(.+?)\`|(${KEY}(?: ${KEY})*)`)

function readLine(line: string): Piece[] {
  const pieces: Piece[] = []
  // Un lien ne garde que son texte.
  let rest = line.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
  for (let found = PIECE.exec(rest); found; found = PIECE.exec(rest)) {
    const [whole, strong, code, keys] = found
    if (found.index) pieces.push({ kind: 'plain', text: rest.slice(0, found.index) })
    if (strong) pieces.push({ kind: 'strong', text: strong })
    else if (code) pieces.push({ kind: 'code', text: code })
    else pieces.push({ kind: 'keys', text: [...keys.matchAll(/>([^<]+)</g)].map(([, key]) => key).filter((key) => key.trim()).join('+') })
    rest = rest.slice(found.index + whole.length)
  }
  if (rest) pieces.push({ kind: 'plain', text: rest })
  return pieces
}

/** Lit la page « Nouveautés » du site, de la version la plus récente à la plus ancienne. */
export function readChangelog(markdown: string): Release[] {
  const releases: Release[] = []
  for (const line of markdown.split(/\r?\n/)) {
    const version = /^## (\d+\.\d+\.\d+)/.exec(line)?.[1]
    if (version) releases.push({ version, groups: [] })
    const groups = releases.at(-1)?.groups
    if (!groups) continue
    if (line.startsWith('### ')) groups.push({ title: line.slice(4), changes: [] })
    else if (line.startsWith('- ')) {
      if (!groups.length) groups.push({ title: '', changes: [] })
      groups.at(-1)!.changes.push(readLine(line.slice(2)))
    }
  }
  return releases
}
