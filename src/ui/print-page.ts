import { openPdf } from './pdf-reader'

/** La finesse d'une imprimante de bureau, en points par pouce. */
const DPI = 300
const POINTS = 72

let last: { container: HTMLElement; style: HTMLStyleElement; urls: string[] } | null = null

/** Les images restent jusqu'à l'impression suivante : le système peut les lire après la fermeture de sa fenêtre. */
function clear() {
  last?.container.remove()
  last?.style.remove()
  last?.urls.forEach((url) => URL.revokeObjectURL(url))
  last = null
}

/**
 * Le moteur web de Windows ne sait imprimer que ce qu'il affiche : chaque feuille devient une image, que
 * `print.css` montre à la place de l'application au moment d'imprimer.
 */
export async function drawSheets(data: Uint8Array, signal: AbortSignal, onProgress: (progress: number) => void) {
  clear()
  const container = document.createElement('div')
  container.className = 'print-sheets'
  const style = document.createElement('style')
  const urls: string[] = []
  const source = await openPdf(data)
  try {
    for (let number = 1; number <= source.numPages; number++) {
      const page = await source.getPage(number)
      const viewport = page.getViewport({ scale: DPI / POINTS })
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(viewport.width)
      canvas.height = Math.round(viewport.height)
      await page.render({ canvas, viewport, intent: 'print' }).promise
      const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve))
      page.cleanup()
      // Rend tout de suite la mémoire de l'image, sans attendre le ramasse-miettes.
      canvas.width = canvas.height = 0
      if (signal.aborted) return urls.forEach((url) => URL.revokeObjectURL(url))
      if (!blob) throw new Error("Une page n'a pas pu être dessinée.")
      const [width, height] = [viewport.width / DPI, viewport.height / DPI]
      if (number === 1) style.textContent = `@page { size: ${width}in ${height}in; margin: 0 }`
      const image = new Image()
      image.src = URL.createObjectURL(blob)
      urls.push(image.src)
      image.style.width = `${width}in`
      // Un arrondi vers le haut ajouterait une feuille blanche.
      image.style.height = `${height - 0.01}in`
      container.append(image)
      onProgress(number / source.numPages)
    }
    await Promise.all([...container.children].map((image) => (image as HTMLImageElement).decode()))
    if (signal.aborted) return urls.forEach((url) => URL.revokeObjectURL(url))
    document.head.append(style)
    document.body.append(container)
    last = { container, style, urls }
  } finally {
    void source.loadingTask.destroy()
  }
}
