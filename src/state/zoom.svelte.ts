import { editor } from '../editor/editor.svelte'

const STEPS = [25, 50, 75, 90, 100, 110, 125, 150, 175, 200, 300]
const [MIN, MAX] = [STEPS[0], STEPS.at(-1)!]
/** Espace laissé autour de la page, comme dans la zone de travail. */
const AROUND = 48

/** Le grossissement de la page, commun au document et à l'aperçu PDF. */
class ZoomState {
  /** En pour cent. */
  value = $state(100)
  /** Les zones qui montrent des pages ; la dernière est celle qu'on voit. */
  #areas: HTMLElement[] = []

  readonly canZoomIn = $derived(this.value < MAX)
  readonly canZoomOut = $derived(this.value > MIN)

  /** À poser sur la zone qui montre les pages. */
  watch = (area: HTMLElement) => {
    this.#areas.push(area)
    const onwheel = (event: WheelEvent) => {
      if (!event.ctrlKey) return
      event.preventDefault()
      if (event.deltaY < 0) this.in()
      else if (event.deltaY > 0) this.out()
    }
    area.addEventListener('wheel', onwheel, { passive: false })
    return () => {
      area.removeEventListener('wheel', onwheel)
      this.#areas = this.#areas.filter((other) => other !== area)
    }
  }

  in = () => (this.value = STEPS.find((step) => step > this.value) ?? MAX)
  out = () => (this.value = STEPS.findLast((step) => step < this.value) ?? MIN)
  reset = () => (this.value = 100)

  #fit(measure: (area: HTMLElement) => number) {
    const area = this.#areas.at(-1)
    if (area) this.value = Math.max(MIN, Math.min(MAX, Math.floor(measure(area) * 100)))
  }
  /** Toute la page tient à l'écran. */
  fitPage = () =>
    this.#fit((area) =>
      Math.min((area.clientHeight - AROUND) / editor.sheet.height, (area.clientWidth - AROUND) / editor.sheet.width),
    )
  fitWidth = () => this.#fit((area) => (area.clientWidth - AROUND) / editor.sheet.width)
}

export const zoom = new ZoomState()
