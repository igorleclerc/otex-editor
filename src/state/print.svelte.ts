import { invoke } from '@tauri-apps/api/core'
import { tick } from 'svelte'
import { editor } from '../editor/editor.svelte'
import { pagesToPrint, toSheets, type PrintChoice } from '../editor/print'
import { isMac } from '../ui/platform'
import { dialog } from './dialog.svelte'
import { session } from './document.svelte'
import { messageOf } from './error'
import { pdf } from './pdf.svelte'
import { ui } from './ui.svelte'

/** La fenêtre « Imprimer » : les pages se choisissent ici, l'imprimante dans la fenêtre du système. */
class PrintState {
  isOpen = $state(false)
  which = $state<PrintChoice['which']>('all')
  range = $state('')
  withTitlePage = $state(true)
  perSheet = $state<1 | 2>(1)
  /** Nombre de pages du PDF, zéro tant qu'il n'est pas prêt. */
  count = $state(0)
  /** Part des feuilles déjà préparées, de 0 à 1. `null` si rien n'est en cours. */
  progress = $state<number | null>(null)
  #current = $state(1)
  #work: AbortController | null = null

  readonly current = $derived(Math.max(1, Math.min(this.#current, this.count)))
  readonly hasTitlePage = $derived(!!editor.titlePage)
  /** `null` si les pages écrites à la main ne se comprennent pas. */
  readonly pages = $derived(
    pagesToPrint({ which: this.which, current: this.current, range: this.range, withTitlePage: this.withTitlePage || !this.hasTitlePage }, this.count),
  )
  readonly sheets = $derived(toSheets(this.pages ?? [], this.perSheet))

  open = () => {
    if (this.isOpen) return
    this.#current = ui.previewOpen ? ui.previewPage : editor.layout.page
    this.which = 'all'
    this.range = ''
    this.withTitlePage = true
    this.count = 0
    this.isOpen = true
    // Une question sur le document doit s'ouvrir après cette fenêtre, sinon elle resterait cachée dessous.
    // Si le document a déjà échoué tel quel, la cause a pu disparaître depuis.
    void tick().then(() => (pdf.upToDate && pdf.error ? pdf.retry() : pdf.update()))
  }

  close = () => {
    this.#work?.abort()
    if (pdf.compiling) pdf.cancel()
    this.isOpen = false
    // La page ne peut pas reprendre le clavier tant que la fenêtre est là.
    if (!ui.previewOpen) void tick().then(() => editor.focus())
  }

  /** Prépare les feuilles, puis ouvre la fenêtre d'impression du système. */
  send = async () => {
    const { data } = pdf
    if (!data || !this.sheets.length || this.progress !== null) return
    const { signal } = (this.#work = new AbortController())
    this.progress = 0
    try {
      const { buildSheets } = await import('../editor/print-sheets')
      const sheets = await buildSheets(data, $state.snapshot(this.sheets), this.perSheet)
      if (signal.aborted) return
      if (isMac) {
        // Le Mac imprime le PDF lui-même. Les en-têtes n'acceptent pas les accents.
        this.#leave()
        await invoke('print_pdf', sheets, { headers: { title: encodeURIComponent(session.name) } })
      } else {
        const { drawSheets } = await import('../ui/print-page')
        await drawSheets(sheets, signal, (progress) => (this.progress = progress))
        if (signal.aborted) return
        this.#leave()
        await tick()
        document.title = session.name
        await invoke('print_window')
      }
    } catch (error) {
      if (!signal.aborted) await dialog.notify("L'impression n'a pas commencé", messageOf(error))
    } finally {
      this.progress = null
    }
  }

  #leave() {
    this.#work = null
    this.close()
  }
}

export const print = new PrintState()
