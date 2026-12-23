import '@fontsource-variable/inter'
import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import { t } from '../i18n/index.svelte'
import { version } from '../../package.json'
// Applique le thème et la langue choisis.
import '../state/settings.svelte'
import '../styles/tokens.css'
import './splash.css'

interface Shown {
  progress: number
  /** La version en cours de téléchargement. */
  update: string | null
}

const bar = document.querySelector<HTMLProgressElement>('#progress')!
const status = document.querySelector<HTMLElement>('#status')!
const later = document.querySelector<HTMLButtonElement>('#later')!
const loading = t('Chargement du moteur LaTeX…')
status.textContent = loading
later.textContent = t('Plus tard')
bar.ariaLabel = t('Chargement')
document.querySelector('.version')!.textContent = `${t('Version {version}', { version })} · ${t('logiciel libre')}`

function show({ progress, update }: Shown) {
  bar.value = progress
  status.textContent = update ? t('Mise à jour vers la version {version}…', { version: update }) : loading
  later.hidden = !update
}

later.onclick = () => void invoke('skip_update')

// La fenêtre n'apparaît qu'à cet appel, une fois dessinée dans le bon thème.
if (isTauri()) {
  await document.fonts.ready
  await invoke('show_splash', { onChange: new Channel<Shown>(show) })
}
