import { readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { ICON_SETS, NAMES, SIGNS, type IconName } from './src/ui/icons/names'

interface Drawing {
  body: string
  parent?: string
  width?: number
  height?: number
}

interface Library {
  icons: Record<string, Drawing>
  aliases?: Record<string, Drawing>
  width?: number
  height?: number
}

const read = (family: string, file: string) =>
  JSON.parse(readFileSync(new URL(`./node_modules/@iconify-json/${family}/${file}.json`, import.meta.url), 'utf8'))

/** Ces familles sont dessinées au trait : sans l'épaisseur d'origine, `Icon` choisit la sienne. */
const STROKES: Partial<Record<string, string>> = { lucide: '2', tabler: '2', iconoir: '1.5', hugeicons: '1.5' }

/**
 * Le module `virtual:icons` : les dessins employés par l'interface, dans chaque série, et les auteurs à citer.
 * Les bibliothèques contiennent des dizaines de milliers d'icônes, dont l'application n'emporte que celles de `NAMES`.
 */
export function icons(): Plugin {
  const id = '\0virtual:icons'
  return {
    name: 'otex-icons',
    resolveId: (source) => (source === 'virtual:icons' ? id : undefined),
    load(loaded) {
      if (loaded !== id) return
      const libraries = new Map<string, Library>()
      const drawings = Object.fromEntries(
        ICON_SETS.map((set) => {
          const { family } = set
          const endings: readonly string[] = 'endings' in set ? set.endings : ['']
          if (!libraries.has(family)) libraries.set(family, read(family, 'icons'))
          const library = libraries.get(family)!
          const drawn = Object.entries(NAMES).flatMap(([name, others]) => {
            const other = family === 'lucide' ? name : others[family]
            if (other === null) return []
            const choices = set.id === 'phosphor-fill' && SIGNS.has(name) ? ['-bold'] : endings
            const found = choices.map((ending) => library.icons[other + ending] ?? library.icons[library.aliases?.[other + ending]?.parent ?? '']).find(Boolean)
            if (!found) throw new Error(`${set.label} n'a pas d'icône « ${other} », demandée pour « ${name} ».`)
            const size = [found.width ?? library.width ?? 16, found.height ?? library.height ?? 16]
            const body = STROKES[family] ? found.body.replaceAll(` stroke-width="${STROKES[family]}"`, '') : found.body
            return [[name as IconName, [`0 0 ${size.join(' ')}`, body]]]
          })
          return [set.id, Object.fromEntries(drawn)]
        }),
      )
      const credits = [...libraries.keys()].map((family) => {
        const { name, author, license } = read(family, 'info')
        return { name, author: author.name, license: license.spdx, url: author.url }
      })
      return `export const drawings = JSON.parse(${JSON.stringify(JSON.stringify(drawings))})\nexport const credits = ${JSON.stringify(credits)}`
    },
  }
}
