import { afterEach, expect, test } from 'vitest'
import { COLORS, composeTitlePage, KIND_GROUPS, KINDS, LAYOUTS } from '../editor/title-page'
import { PALETTES } from '../editor/math'
import { CITATION_STYLES, SOURCE_FIELDS, SOURCE_TYPES } from '../editor/sources'
import { SLOTS } from '../editor/bands'
import { FORMATS, MARGINS, ORIENTATIONS } from '../editor/sheet'
import { createDocument, SECTORS, TEMPLATES, type TemplateId } from '../editor/templates'
import { ICON_SETS } from '../ui/icons/names'
import { ENGLISH } from './english'
import { setLanguage, t } from './index.svelte'

const files = import.meta.glob<string>(['../**/*.{ts,svelte}', '!../**/*.test.ts', '!./english.ts', '!../editor/trial.ts'], { eager: true, query: '?raw', import: 'default' })
const rust = import.meta.glob<string>('../../src-tauri/src/*.rs', { eager: true, query: '?raw', import: 'default' })

const LITERAL = String.raw`'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"`
/** Les textes montrés par `t`, ou par un composant ou une fenêtre qui les traduit. */
const SHOWN = [
  String.raw`(?<![\w.$])(?:mark|style|list|align|language)\(\s*(${LITERAL})`,
  String.raw`\b(?:label|title|message|description|content|empty|text)(?:=|: )(${LITERAL})`,
  String.raw`\bnotify\(\s*(${LITERAL})(?:,\s*(${LITERAL}))?`,
  String.raw`\bnew (?:Error|TexError)\((${LITERAL})`,
  String.raw`\bthrow (${LITERAL})`,
  String.raw`\breturn (${LITERAL})\n`,
  // Les deux branches de « condition ? 'a' : 'b' », et les listes de textes.
  String.raw`\? (${LITERAL}) : (${LITERAL})`,
  String.raw`[[(] ?(${LITERAL}), (?:${LITERAL}|[a-zA-Z])`,
  String.raw`\w+: (${LITERAL})[,\s]`,
]
const read = (literal: string) =>
  literal.slice(1, -1).replace(/\\u([0-9a-f]{4})/g, (_, code: string) => String.fromCharCode(parseInt(code, 16))).replace(/\\(.)/g, '$1')

/** Un mot français se reconnaît à son accent ou à sa majuscule ; le reste est du code. */
const isText = (text: string) => /[éèêàçùûôîœ«]/i.test(text) || /^\p{Lu}[\p{Ll}']{2,}(\s|$|[.…])/u.test(text)

/** Les textes identiques dans les deux langues, et les noms propres. */
const SAME = new Set<string>([
  ...['10.xxxx/…', 'https://…', 'REF-001', 'DOI', 'ISBN', 'APA 7', 'IEEE', 'Tectonic', 'Alt', 'Cmd', 'Ctrl', 'English'],
  ...['Latin Modern Roman', 'Latin Modern Sans', 'Times (Termes)', 'Palatino (Pagella)', 'Helvetica (Heros)'],
  ...ICON_SETS.map(({ label }) => label),
  // Du code, ou les mots que LaTeX écrit dans la langue du document.
  ...['Huge', 'Large', 'Ctrl+Entrée', 'Chapitre', 'Chapter', 'Table', 'Abstract', 'Bibliography', 'References', '1ʳᵉ éd'],
])

function shownTexts(): Set<string> {
  const texts = new Set<string>()
  for (const source of Object.values(files)) {
    const code = source.replace(/<style>[\s\S]*<\/style>/, '').replace(/^\s*(\/\/|\*|\/\*).*$/gm, '').replace(/^import .*$/gm, '')
    for (const [, literal] of code.matchAll(new RegExp(String.raw`(?<![\w.$])t\(\s*(${LITERAL})`, 'g'))) texts.add(read(literal))
    for (const pattern of SHOWN) for (const [, ...found] of code.matchAll(new RegExp(pattern, 'g'))) for (const literal of found) if (literal && isText(read(literal))) texts.add(read(literal))
  }
  for (const [path, source] of Object.entries(rust)) {
    // Le téléchargement d'une version n'échoue que dans le journal.
    if (path.endsWith('update.rs')) continue
    const code = source.split('mod tests')[0]
    for (const [, literal] of code.matchAll(/(?:Err\(\s*|"?=> |ok_or(?:_else)?\((?:\|\| )?|map_err\(\|_\| )("(?:[^"\\]|\\.)*")(?!\))/g)) if (isText(read(literal))) texts.add(read(literal))
  }
  const add = (...all: (string | undefined)[]) => all.forEach((text) => text && texts.add(text))
  for (const { label, heading, presented, details, footer, fields } of Object.values(KINDS)) {
    add(label, heading, presented, ...[...details, ...footer].map(([before]) => before))
    for (const field of fields) add(field.label, field.short, field.example)
  }
  add(...KIND_GROUPS.map(([label]) => label), ...Object.values(LAYOUTS), ...Object.values(COLORS))
  for (const [name, symbols] of Object.entries(PALETTES)) add(name, ...symbols.map((symbol) => symbol.name))
  for (const fields of Object.values(SOURCE_FIELDS)) for (const { label, placeholder } of fields) add(label, placeholder)
  add(...Object.values(CITATION_STYLES), ...Object.values(SOURCE_TYPES), ...Object.values(SLOTS), ...Object.values(ORIENTATIONS))
  add(...[...Object.values(FORMATS), ...Object.values(MARGINS)].map(({ label }) => label), ...SECTORS.map(([label]) => label))
  for (const [id, { label, description }] of Object.entries(TEMPLATES)) {
    add(label, description)
    createDocument(id as TemplateId, 'fr').descendants((node) => void add(node.text))
  }
  return new Set([...texts].filter((text) => /\p{L}{2}/u.test(text)))
}

afterEach(() => setLanguage('fr'))

test('chaque texte montré a sa traduction', () => {
  const missing = [...shownTexts()].filter((text) => !Object.hasOwn(ENGLISH, text) && !SAME.has(text))
  expect(missing).toEqual([])
})

test('aucun texte n’est écrit directement dans une page', () => {
  const left = Object.entries(files).flatMap(([path, source]) => {
    if (!path.endsWith('.svelte')) return []
    const markup = source.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').replace(/<!--[\s\S]*?-->/g, '')
    return [...markup.matchAll(/(?<!=)>([^<>{}=]*\p{L}{3}[^<>{}=]*)[<{]/gu)].map(([, text]) => `${path}: ${text.trim()}`).filter((text) => !text.endsWith('OTex Editor'))
  })
  expect(left).toEqual([])
})

test('écrit les valeurs et les pluriels', () => {
  const pages = (count: number) => t('{count} {count|source|sources}', { count })
  expect([pages(0), pages(1), pages(2)]).toEqual(['0 source', '1 source', '2 sources'])
  expect(t('Annuler##undo')).toBe('Annuler')
  setLanguage('en')
  expect([pages(0), pages(1), pages(2)]).toEqual(['0 sources', '1 source', '2 sources'])
  expect(t('Annuler##undo')).toBe('Undo')
  expect(t('Rapport de Zoé')).toBe('Rapport de Zoé')
})

test('garde chaque valeur dans la traduction', () => {
  const names = (text: string) => [...new Set([...text.matchAll(/\{(\w+)[|}]/g)].map(([, name]) => name))].filter((name) => name !== 'document').sort()
  for (const [french, english] of Object.entries(ENGLISH)) expect(names(english), french).toEqual(names(french))
})

test('un modèle en anglais ne garde aucun mot français', () => {
  for (const id of Object.keys(TEMPLATES) as TemplateId[]) {
    const doc = createDocument(id, 'en')
    expect(doc.textContent).not.toMatch(/[éèêàçùûôîœ«]/i)
    if (doc.attrs.titlePage) expect(JSON.stringify(composeTitlePage(doc.attrs.titlePage, 89, 'en', true))).not.toMatch(/[éèêàçùûôîœ«]/i)
  }
})
