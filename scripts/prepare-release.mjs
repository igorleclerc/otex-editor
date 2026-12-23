// Réunit les fichiers d'une version à publier, et écrit `latest.json`, que lit l'application pour se mettre à jour.
// Usage : node scripts/prepare-release.mjs <fichiers construits> <dossier à publier> <propriétaire/dépôt>
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const [built, output, repository] = process.argv.slice(2)
const { version } = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

/** Par système, au nom que lui donne Tauri : le nom lisible, l'installateur, et le fichier qui met à jour. */
const SYSTEMS = {
  'darwin-aarch64': { name: 'Mac-Apple-Silicon', installer: '.dmg', update: '.app.tar.gz' },
  'darwin-x86_64': { name: 'Mac-Intel', installer: '.dmg', update: '.app.tar.gz' },
  'windows-x86_64': { name: 'Windows', installer: '.exe', update: '.exe' },
}

await mkdir(output, { recursive: true })
const platforms = {}
for (const [system, { name, installer, update }] of Object.entries(SYSTEMS)) {
  const files = await readdir(join(built, system), { recursive: true })
  const find = (extension) => {
    const found = files.filter((file) => file.endsWith(extension))
    if (found.length !== 1) throw new Error(`${system} : ${found.length} fichier ${extension} au lieu d'un`)
    return join(built, system, found[0])
  }
  const nameOf = (extension) => `OTex-Editor-${version}-${name}${extension}`
  for (const extension of new Set([installer, update])) await copyFile(find(extension), join(output, nameOf(extension)))
  platforms[system] = {
    url: `https://github.com/${repository}/releases/download/v${version}/${nameOf(update)}`,
    signature: (await readFile(find(`${update}.sig`), 'utf8')).trim(),
  }
}
await writeFile(join(output, 'latest.json'), JSON.stringify({ version, pub_date: new Date().toISOString(), platforms }, null, 2))
