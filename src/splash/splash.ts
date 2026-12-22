import '@fontsource-variable/inter'
import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import { version } from '../../package.json'
import { ui } from '../state/ui.svelte'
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
const loading = status.textContent
document.querySelector('#version')!.textContent = version
document.documentElement.dataset.theme = ui.theme

function show({ progress, update }: Shown) {
  bar.value = progress
  status.textContent = update ? `Mise à jour vers la version ${update}…` : loading
  later.hidden = !update
}

later.onclick = () => void invoke('skip_update')

// La fenêtre n'apparaît qu'à cet appel, une fois dessinée dans le bon thème.
if (isTauri()) {
  await document.fonts.ready
  await invoke('show_splash', { onChange: new Channel<Shown>(show) })
}
