<script lang="ts">
  import { t } from '../i18n/index.svelte'
  import type { PDFDocumentProxy } from 'pdfjs-dist'

  interface Props {
    source: PDFDocumentProxy
    number: number
    /** Largeur affichée, en pixels. */
    width: number
  }
  let { source, number, width }: Props = $props()

  let canvas: HTMLCanvasElement
  let visible = $state(false)
  let ratio = $state(297 / 210)

  /** Seules les pages proches de la zone visible sont dessinées. */
  function watch(element: HTMLElement) {
    const observer = new IntersectionObserver(([entry]) => (visible = entry.isIntersecting), {
      root: element.closest('.pages, nav'),
      rootMargin: '600px 0px',
    })
    observer.observe(element)
    return () => observer.disconnect()
  }

  $effect(() => {
    if (!visible || !width) return
    const drawing = new AbortController()
    draw(source, number, width, drawing.signal).catch((error) => {
      if (!drawing.signal.aborted) console.error(error)
    })
    return () => drawing.abort()
  })

  async function draw(source: PDFDocumentProxy, number: number, width: number, signal: AbortSignal) {
    const page = await source.getPage(number)
    if (signal.aborted) return
    const natural = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: (width * devicePixelRatio) / natural.width })
    // Dessinée à part puis copiée : l'ancienne image reste en place, sans clignotement.
    const buffer = document.createElement('canvas')
    buffer.width = Math.round(viewport.width)
    buffer.height = Math.round(viewport.height)
    const task = page.render({ canvas: buffer, viewport })
    signal.addEventListener('abort', () => task.cancel())
    await task.promise
    if (signal.aborted) return
    ratio = natural.height / natural.width
    canvas.width = buffer.width
    canvas.height = buffer.height
    canvas.getContext('2d')!.drawImage(buffer, 0, 0)
  }
</script>

<div class="page" role="img" aria-label={t('Page {page}', { page: number })} style:width="{width}px" style:height="{width * ratio}px" {@attach watch}>
  <canvas bind:this={canvas}></canvas>
</div>

<style>
  .page {
    flex: none;
    background: #fff;
    box-shadow: var(--shadow-page);
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
</style>
