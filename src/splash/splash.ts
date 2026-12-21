import '@fontsource-variable/inter'
import { Channel, invoke, isTauri } from '@tauri-apps/api/core'
import { version } from '../../package.json'
import { ui } from '../state/ui.svelte'
import '../styles/tokens.css'
import './splash.css'

const bar = document.querySelector<HTMLProgressElement>('#progress')!
document.querySelector('#version')!.textContent = version
document.documentElement.dataset.theme = ui.theme

// La fenêtre n'apparaît qu'à cet appel, une fois dessinée dans le bon thème.
if (isTauri()) {
  await document.fonts.ready
  await invoke('show_splash', { onProgress: new Channel<number>((progress) => (bar.value = progress)) })
}
