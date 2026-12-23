import type { Node } from 'prosemirror-model'
import { EditorState } from 'prosemirror-state'
import { expect, test, vi } from 'vitest'
import { readTex } from './from-tex'
import { fillEmptyParts, flattenParts, hasWholeParts, joinParts, keepParts, splitParts, type Part } from './parts'
import { schema } from './schema'
import { writeTex, type TexFile } from './to-tex'

const MAIN = String.raw`\documentclass{report}
\begin{document}
\tableofcontents
\include{chapitres/un}   % le premier
\input{chapitres/deux.tex}\input{vide}
% \input{commente}
\input{absent}
\begin{figure}\input{dessin}\end{figure}
Fin.
\end{document}
`
const FILES: Record<string, string> = {
  'chapitres/un.tex': '\n% Chapitre un\n\\chapter{Un}\nDu   texte.\n\n\\input{chapitres/detail}\n\nEncore.\n',
  'chapitres/detail.tex': 'Un détail. % sans retour à la ligne',
  'chapitres/deux.tex': '\\chapter{Deux}\r\n\r\nLa suite.\r\n',
  'vide.tex': '',
  'dessin.tex': 'dessin',
}

async function open(main = MAIN, files = FILES) {
  const read = vi.fn(async (paths: string[]) => paths.map((path) => files[path] ?? null))
  const { source, parts } = await joinParts(main, read)
  const tex = readTex(source, { pictures: new Map(), sources: [], parts })
  const doc = schema.nodes.doc.create(tex.settings, fillEmptyParts(tex.blocks.map(({ node }) => node)))
  doc.check()
  const file: TexFile = { ...tex, source, images: new Map() }
  return { doc, file, parts, save: (doc: Node) => split(writeTex(doc, file).source, parts), read }
}

function split(source: string, parts: Part[]) {
  const { source: main, files } = splitParts(source, parts)
  return { main, files: Object.fromEntries(files.map(({ path, contents }) => [path, contents])) }
}

const { dessin, ...OPENED } = Object.fromEntries(Object.entries(FILES).map(([path, contents]) => [path.replace('.tex', ''), contents]))
const opened = Object.fromEntries(Object.entries(OPENED).map(([name, contents]) => [`${name}.tex`, contents]))

/** Le document après avoir remplacé un texte par un autre. */
function replace(doc: Node, before: string, after: string): Node {
  const state = EditorState.create({ doc })
  let at = -1
  doc.descendants((node, pos) => {
    const index = node.isText ? node.text!.indexOf(before) : -1
    if (index >= 0) at = pos + index
  })
  return state.apply(state.tr.insertText(after, at, at + before.length)).doc
}

test('montre les chapitres et les rend à leurs fichiers à l’identique', async () => {
  const { doc, save, read, parts } = await open()
  expect(dessin).toBe('dessin')
  expect(doc.children.filter(({ type }) => type.name === 'heading').map((node) => node.textContent)).toEqual(['Un', 'Deux'])
  expect(doc.textContent).toContain('Un détail.')
  expect(read.mock.calls.flat(2)).not.toContain('commente.tex')
  expect(parts.map(({ path }) => path)).toEqual(['chapitres/un.tex', 'chapitres/detail.tex', 'chapitres/deux.tex', 'vide.tex'])
  expect(save(doc)).toEqual({ main: MAIN, files: opened })
})

test('n’écrit que dans le fichier modifié', async () => {
  const { doc, save } = await open()
  expect(save(replace(doc, 'détail', 'grand détail'))).toEqual({
    main: MAIN,
    files: { ...opened, 'chapitres/detail.tex': 'Un grand détail. % sans retour à la ligne\n' },
  })
  expect(save(replace(doc, 'Deux', 'Second'))).toEqual({
    main: MAIN,
    files: { ...opened, 'chapitres/deux.tex': '\\chapter{Second}\r\n\r\nLa suite.\r\n' },
  })
  // Un fichier vide reçoit ce qu'on y écrit.
  const state = EditorState.create({ doc })
  let empty = -1
  doc.forEach((node, pos) => {
    if (node.type.name === 'paragraph' && !node.childCount) empty = pos
  })
  expect(save(state.apply(state.tr.insertText('Nouveau', empty + 1)).doc)).toEqual({ main: MAIN, files: { ...opened, 'vide.tex': 'Nouveau\n' } })
})

test('retire un chapitre entier, mais pas un seul de ses bords', async () => {
  const { doc, save } = await open()
  const edges = doc.children.flatMap(({ type, attrs }, index) => (type.name === 'part_edge' && attrs.path === 'chapitres/deux.tex' ? [index] : []))
  const without = (from: number, to: number) => doc.type.create(doc.attrs, doc.children.filter((_, index) => index < from || index > to))
  const shorter = without(edges[0], edges[1])
  expect(hasWholeParts(shorter)).toBe(true)
  const { main, files } = save(shorter)
  expect(main).toBe(MAIN.replace('   % le premier\n\\input{chapitres/deux.tex}', '\n\n'))
  expect(files).not.toHaveProperty(['chapitres/deux.tex'])
  expect(hasWholeParts(doc)).toBe(true)
  expect(hasWholeParts(without(edges[0], edges[0]))).toBe(false)
  expect(hasWholeParts(without(edges[1], edges[1] + 1))).toBe(false)
  expect(() => save(without(edges[0], edges[0]))).toThrow()
})

test('laisse la commande quand le fichier ne peut pas être montré', async () => {
  const main = (body: string) => `\\documentclass{article}\n\\begin{document}\n${body}\n\\end{document}\n`
  const files = { 'a.tex': 'A \\endinput', 'b.tex': '\\begin{itemize}', 'c.tex': 'C', 'd.tex': '\\input{d}D' }
  for (const body of ['\\input{a}', '\\input{b}', 'Voir \\input{c} ici.']) expect((await open(main(body), files)).parts).toEqual([])
  expect((await open(main('\\input{c}\n\n\\input{c}'), files)).parts).toHaveLength(1)
  expect((await open(main('\\input{d}'), files)).parts).toHaveLength(1)
  expect((await open(main('\\include{c}').replace('\\begin{doc', '\\includeonly{x}\\begin{doc'), files)).parts).toEqual([])
})

test('réunit les fichiers pour le PDF et pour la copie de secours', async () => {
  const { doc, file, parts } = await open()
  const { source } = writeTex(replace(doc, 'suite', 'fin'), file)
  const flat = flattenParts(source, parts)
  expect(flat).not.toMatch(/otex|\\include\{|\\input\{chap/)
  expect(flat).toContain('\\clearpage{}\n% Chapitre un')
  expect(flat).toContain('La fin.')

  const again = await joinParts(keepParts(source, parts), async () => [])
  expect(again).toEqual({ source, parts })
})
