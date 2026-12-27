import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { canvasOf } from './model.js'
import { embedded, scriptURL } from './embedded.js'

if (import.meta.env.SLIDEPEEL_BUNDLED) {
  const url = scriptURL(embedded('pdf.worker.js'))
  GlobalWorkerOptions.workerPort = new Worker(url)
  URL.revokeObjectURL(url)
} else {
  GlobalWorkerOptions.workerSrc = workerUrl
}

class EmbeddedPdfData {
  async fetch({ kind, filename }) {
    const folders = { standardFontDataUrl: 'standard_fonts', cMapUrl: 'cmaps', wasmUrl: 'wasm' }
    return embedded(folders[kind] + '/' + filename)
  }
}

// Render the selected pages only. No viewer, scripting manager or interactive
// link layer is mounted. Pass the document as bytes, never as a remote URL.
export async function inspectPdf(bytes) {
  if (bytes.length > 30 * 1024 * 1024) throw new Error('Oversized PDF')
  const base = new URL('./pdf/', document.baseURI).href
  const task = getDocument({
    data: bytes,
    cMapUrl: base + 'cmaps/',
    cMapPacked: true,
    standardFontDataUrl: base + 'standard_fonts/',
    wasmUrl: base + 'wasm/',
    iccUrl: base + 'iccs/',
    ...(import.meta.env.SLIDEPEEL_BUNDLED
      ? { useWorkerFetch: false, BinaryDataFactory: EmbeddedPdfData, disableWorkerRendering: true }
      : { useWorkerFetch: true }),
    enableXfa: false,
    stopAtErrors: true,
    maxImageSize: 32_000_000,
    canvasMaxAreaInBytes: 32_000_000,
  })
  try {
    const pdf = await task.promise
    if (pdf.numPages < 1 || pdf.numPages > 200) throw new Error('Page limit')
    return {
      count: pdf.numPages,
      close: () => task.destroy(),
      async render(number, preview = false) {
        const page = await pdf.getPage(number)
        try {
          const { width: w, height: h } = page.getViewport({ scale: 1 })
          if (![w, h].every((v) => Number.isFinite(v) && v > 0) || Math.max(w / h, h / w) > 9)
            throw new Error('Invalid page dimensions')
          const scale = Math.min((preview ? 360 : 2200) / Math.max(w, h), Math.sqrt(3e6 / (w * h)))
          const viewport = page.getViewport({ scale })
          const canvas = canvasOf(Math.round(viewport.width), Math.round(viewport.height))
          await page.render({ canvas, viewport, background: 'white' }).promise
          return canvas
        } finally {
          page.cleanup()
        }
      },
    }
  } catch (error) {
    await task.destroy()
    throw error
  }
}
