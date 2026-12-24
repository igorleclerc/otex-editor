import { existsSync, readFileSync } from 'node:fs'
import type { Plugin } from 'vite'
import { ICON_SETS, LIKE_LUCIDE, NAMES, SIGNS, TINY, type IconName } from './src/ui/icons/names'

type Set = (typeof ICON_SETS)[number]

interface Drawing {
  body: string
  parent?: string
  width?: number
  height?: number
}

/** Une famille telle que la distribue Iconify. */
interface Library {
  icons: Record<string, Drawing>
  aliases?: Record<string, Drawing>
  width?: number
  height?: number
}

/** Un dessin par son nom, et les auteurs à citer. */
interface Source {
  find: (name: string) => [viewBox: string, body: string] | undefined
  credit: { name: string; author: string; license: string; url: string; licenseUrl: string }
}

const read = (path: string) => readFileSync(new URL(`./node_modules/${path}`, import.meta.url), 'utf8')

/** Ces familles sont dessinées au trait : sans l'épaisseur d'origine, `Icon` choisit la sienne. */
const STROKES: Partial<Record<Set['family'], string>> = { lucide: '2', tabler: '2', iconoir: '1.5', hugeicons: '1.5', solar: '1.5', vadivam: '2' }

/** Les familles d'Icons D2 : un fichier SVG par icône. Solar y est retouchée, les autres sont d'origine. */
const D2: Partial<Record<Set['family'], { folder: string; name: string; isModified?: boolean }>> = {
  solar: { folder: '', name: 'Solar', isModified: true },
  pixelarticons: { folder: 'pixelarticons/', name: 'Pixelarticons' },
  sticker: { folder: 'sticker/', name: 'withicons Sticker' },
  vadivam: { folder: 'vadivam/', name: 'Vadivam' },
}

function open(family: Set['family']): Source {
  const d2 = D2[family]
  if (d2) {
    const root = `@icons-d2/svg/${d2.folder}`
    const { author, license } = JSON.parse(read(`${root}manifest.json`)).source
    return {
      find: (name) => {
        const path = `${root}svg/${name}.svg`
        if (!existsSync(new URL(`./node_modules/${path}`, import.meta.url))) return
        const [, viewBox, body] = /^<svg[^>]* viewBox="([\d. ]+)"[^>]*>(.*)<\/svg>\s*$/s.exec(read(path))!
        return [viewBox, body]
      },
      credit: { name: d2.name, author: d2.isModified ? `${author.name}, Icons D2` : author.name, license: license.spdx, url: author.url, licenseUrl: license.url },
    }
  }
  const library: Library = JSON.parse(read(`@iconify-json/${family}/icons.json`))
  const { name, author, license } = JSON.parse(read(`@iconify-json/${family}/info.json`))
  return {
    find: (name) => {
      const found = library.icons[name] ?? library.icons[library.aliases?.[name]?.parent ?? '']
      return found && [`0 0 ${found.width ?? library.width ?? 16} ${found.height ?? library.height ?? 16}`, found.body]
    },
    credit: { name, author: author.name, license: license.spdx, url: author.url, licenseUrl: license.url },
  }
}

/** Le nom de l'icône dans une autre famille. */
function nameIn(family: Set['family'], name: IconName): string | null {
  if (family === 'lucide') return name
  if (family === 'vadivam' || family === 'sticker') return (LIKE_LUCIDE[family] as Partial<Record<IconName, string>>)[name] ?? name
  return NAMES[name][family]
}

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
      const sources = new Map<Set['family'], Source>()
      const draw = (set: Set, name: IconName) => {
        const other = nameIn(set.family, name)
        if (other === null || ('hasPlainSigns' in set && TINY.has(name))) return []
        const endings: readonly string[] = set.id === 'phosphor-fill' && SIGNS.has(name) ? ['-bold'] : 'endings' in set ? set.endings : ['']
        const found = endings.map((ending) => sources.get(set.family)!.find(other + ending)).find(Boolean)
        if (!found) throw new Error(`${set.label} n'a pas d'icône « ${other} », demandée pour « ${name} ».`)
        const [viewBox, body] = found
        // Ces dessins entrent tels quels dans la page.
        if (/<(script|foreignObject|image|a)\b|\son\w+=|(href|src)="(?!#)/i.test(body)) throw new Error(`${set.label} : « ${other} » contient autre chose qu'un dessin.`)
        const stroke = STROKES[set.family]
        return [[name, [viewBox, stroke ? body.replaceAll(` stroke-width="${stroke}"`, '') : body]]]
      }
      const drawings = Object.fromEntries(
        ICON_SETS.map((set) => {
          if (!sources.has(set.family)) sources.set(set.family, open(set.family))
          return [set.id, Object.fromEntries((Object.keys(NAMES) as IconName[]).flatMap((name) => draw(set, name)))]
        }),
      )
      const credits = [...sources.values()].map(({ credit }) => credit)
      return `export const drawings = JSON.parse(${JSON.stringify(JSON.stringify(drawings))})\nexport const credits = ${JSON.stringify(credits)}`
    },
  }
}
