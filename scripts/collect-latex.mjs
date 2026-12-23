// Rassemble les fichiers LaTeX dont les documents ont besoin, pour les livrer avec l'application :
// sans eux, le premier PDF demanderait plusieurs centaines de téléchargements.
// Des documents d'essai, qui emploient toute la mise en forme, disent à Tectonic lesquels prendre.
import { spawn, spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { svelte } from '@sveltejs/vite-plugin-svelte'
import { createServer } from 'vite'
import { popularDocuments } from './popular-latex.mjs'

const folder = fileURLToPath(new URL('../src-tauri/binaries/', import.meta.url))
const cache = join(folder, 'latex-cache')
const archive = join(folder, 'latex-files.tar.gz')
const stamp = join(folder, 'latex-files.id')

/** Le LaTeX vient du code de l'éditeur : la liste des fichiers suit donc ses évolutions. */
async function trialDocuments() {
  const vite = await createServer({
    configFile: false,
    plugins: [svelte()],
    appType: 'custom',
    logLevel: 'error',
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })
  try {
    const { trialLatex } = await vite.ssrLoadModule('/src/editor/trial.ts')
    return [...trialLatex(), ...popularDocuments.map((source) => ({ source, images: [] }))]
  } finally {
    await vite.close()
  }
}

let received = 0

function compile(program, cwd) {
  return new Promise((resolve, reject) => {
    const env = { ...process.env, TECTONIC_CACHE_DIR: cache }
    const child = spawn(program, ['-X', 'compile', '--untrusted', 'document.tex'], { cwd, env })
    let log = ''
    const read = (chunk) => {
      log += chunk
      const count = log.split('note: downloading ').length - 1
      if (count && process.stdout.isTTY) process.stdout.write(`\rFichiers reçus : ${received + count}`)
    }
    child.stdout.on('data', read)
    child.stderr.on('data', read)
    child.on('error', reject)
    child.on('close', (code) => {
      received += log.split('note: downloading ').length - 1
      if (code === 0) resolve()
      else reject(new Error(log.trim().split('\n').slice(-5).join('\n')))
    })
  })
}

async function collect() {
  const engine = readdirSync(folder).find((name) => name.endsWith('.version'))
  const program = join(folder, engine.replace('.version', process.platform === 'win32' ? '.exe' : ''))
  const documents = await trialDocuments()
  const id = createHash('sha256')
    .update(readFileSync(join(folder, engine)))
    .update(JSON.stringify(documents))
    .digest('hex')
    .slice(0, 16)
  if (existsSync(archive) && existsSync(stamp) && readFileSync(stamp, 'utf8') === id) return

  console.log('Téléchargement des fichiers LaTeX, une seule fois. Cela peut prendre quelques minutes…')
  await rm(stamp, { force: true })
  await mkdir(cache, { recursive: true })
  const temporary = await mkdtemp(join(folder, 'trial-'))
  try {
    for (const { source, images } of documents) {
      await writeFile(join(temporary, 'document.tex'), source)
      for (const { name, data } of images) await writeFile(join(temporary, name), data, 'base64')
      await compile(program, temporary)
    }
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
  const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar'
  const { status, error, stderr } = spawnSync(tar, ['-czf', '../latex-files.tar.gz', '.'], { cwd: cache, encoding: 'utf8' })
  if (status !== 0) throw error ?? new Error(stderr)
  await writeFile(stamp, id)
  console.log('\nFichiers LaTeX prêts.')
}

try {
  await collect()
} catch (error) {
  console.error(`Les fichiers LaTeX n'ont pas pu être rassemblés : ${error.message}`)
  process.exitCode = 1
}
