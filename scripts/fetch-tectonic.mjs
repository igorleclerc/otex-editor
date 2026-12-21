// Télécharge Tectonic, le moteur qui produit les PDF, et le place là où Tauri l'attend.
// L'archive officielle n'est utilisée que si son empreinte est celle notée ici.
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync } from 'node:fs'
import { chmod, copyFile, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'

const VERSION = '0.17.0'

/** Par système : la cible Rust, l'archive publiée par Tectonic et son empreinte SHA-256. */
const BUILDS = {
  'win32-x64': {
    triple: 'x86_64-pc-windows-msvc',
    archive: 'x86_64-pc-windows-msvc.zip',
    sha256: 'f61ce51f0b0ade1015b7de7ef368541c5424e9756ecbd0d7af97d6d48030845f',
  },
  'darwin-arm64': {
    triple: 'aarch64-apple-darwin',
    archive: 'aarch64-apple-darwin.tar.gz',
    sha256: 'a3f1cac7c5678f01661a92212f58480ae3b0634115d880dbc59e2953ded45667',
  },
  'darwin-x64': {
    triple: 'x86_64-apple-darwin',
    archive: 'x86_64-apple-darwin.tar.gz',
    sha256: '7c90ef5b6ddb1eb1937e4337add5237b79338e4b9676459fa91187d24d6cdf80',
  },
  'linux-x64': {
    triple: 'x86_64-unknown-linux-gnu',
    archive: 'x86_64-unknown-linux-musl.tar.gz',
    sha256: '8533d07f9ccbd7a65824b9e0459041bca34af1eb33daba48f59215593753a3b7',
  },
  'linux-arm64': {
    triple: 'aarch64-unknown-linux-gnu',
    archive: 'aarch64-unknown-linux-musl.tar.gz',
    sha256: 'b10954a95404f3ab2328d2fa59a5ebab8e657f893fab096f98be8db7c0c979b8',
  },
}

const folder = fileURLToPath(new URL('../src-tauri/binaries/', import.meta.url))

async function fetchTectonic({ triple, archive, sha256 }) {
  const extension = process.platform === 'win32' ? '.exe' : ''
  const destination = join(folder, `otex-tectonic-${triple}${extension}`)
  const stamp = join(folder, `otex-tectonic-${triple}.version`)
  const installed = existsSync(stamp) ? await readFile(stamp, 'utf8') : null
  if (installed === VERSION && existsSync(destination)) return

  const url = `https://github.com/tectonic-typesetting/tectonic/releases/download/tectonic%40${VERSION}/tectonic-${VERSION}-${archive}`
  console.log(`Téléchargement de Tectonic ${VERSION}, une seule fois…`)
  const response = await fetch(url)
  if (!response.ok) throw new Error(`${url} a répondu ${response.status}`)
  const contents = Buffer.from(await response.arrayBuffer())
  const actual = createHash('sha256').update(contents).digest('hex')
  if (actual !== sha256) throw new Error(`l'empreinte de l'archive est inattendue (${actual})`)

  await mkdir(folder, { recursive: true })
  const temporary = await mkdtemp(join(folder, 'download-'))
  try {
    await writeFile(join(temporary, archive), contents)
    // Le tar fourni avec Windows sait lire un zip ; celui de Git, qui peut passer avant lui, ne sait pas.
    const tar = process.platform === 'win32' ? join(process.env.SystemRoot, 'System32', 'tar.exe') : 'tar'
    const { status, error, stderr } = spawnSync(tar, ['-xf', archive], { cwd: temporary, encoding: 'utf8' })
    if (status !== 0) throw error ?? new Error(stderr)
    const program = join(temporary, `tectonic${extension}`)
    await chmod(program, 0o755)
    await rm(stamp, { force: true })
    await rename(program, destination).catch(() => copyFile(program, destination))
    await writeFile(stamp, VERSION)
  } finally {
    await rm(temporary, { recursive: true, force: true })
  }
}

try {
  const build = BUILDS[`${process.platform}-${process.arch}`]
  if (!build) throw new Error(`aucune version pour ${process.platform} ${process.arch}`)
  await fetchTectonic(build)
} catch (error) {
  console.error(`Tectonic n'a pas pu être installé : ${error.message}`)
  if (error.cause) console.error(error.cause.message)
  process.exitCode = 1
}
