import Tesseract from 'tesseract.js'
import { maskGraphics, combine } from './graphics.js'
import { ocrWorkerURL } from './embedded.js'

function tidy(text) {
  // The Chinese model inserts spaces at dictionary word boundaries.
  return text
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/([\p{Script=Han}，。！？；：、）》」】]) (?=\p{Script=Han})/gu, '$1')
    .replace(/ +([，。！？；：、）》」】])/gu, '$1')
    .replace(/([（《「【]) +/gu, '$1')
}

function splitLine(line) {
  const words = line.words?.filter((word) => word.text.trim() && word.bbox)
  if (!words?.length) return line.bbox && line.text ? [[line]] : []

  // Sparse-text segmentation can still join neighbouring columns. Use the
  // line height as a font-relative unit so normal word spaces stay intact.
  const limit = 1.5 * (line.bbox.y1 - line.bbox.y0)
  const runs = [[words[0]]]
  for (let i = 1; i < words.length; i++) {
    if (words[i].bbox.x0 - words[i - 1].bbox.x1 > limit) runs.push([])
    runs.at(-1).push(words[i])
  }
  // Some CJK words have synthetic boxes larger than their actual glyphs.
  // Prefer the detected line bounds whenever we haven't split the text.
  return runs.length === 1 && line.text?.trim() ? [[line]] : runs
}

export function extractLines(blocks, scaleX = 1, scaleY = 1) {
  const result = []
  const lines = (blocks ?? []).flatMap((block) =>
    block.paragraphs.flatMap((paragraph) => paragraph.lines),
  )
  for (const line of lines) {
    for (const words of splitLine(line)) {
      const text = tidy(words.map((word) => word.text).join(' '))
      if (!text) continue
      const boxes = words.map((word) => word.bbox)
      const { x0, y0, x1, y1 } = line.bbox
      const x = Math.floor(Math.max(x0, Math.min(...boxes.map((b) => b.x0))) * scaleX)
      const y = Math.floor(Math.max(y0, Math.min(...boxes.map((b) => b.y0))) * scaleY)
      const w = Math.ceil(Math.min(x1, Math.max(...boxes.map((b) => b.x1))) * scaleX) - x
      const h = Math.ceil(Math.min(y1, Math.max(...boxes.map((b) => b.y1))) * scaleY) - y
      if (w <= 0 || h <= 0) continue
      const average =
        words.reduce((sum, word) => sum + (word.confidence ?? line.confidence ?? 0), 0) /
        words.length
      const confidence = Math.max(0, Math.min(100, Math.round(average)))
      // Sparse OCR sometimes turns a solid bullet into a pair of brackets
      // or bars. Leave those low-confidence fragments in the source image.
      if (confidence < 65 && /^[\[\]|¦\s]+$/u.test(text)) continue
      result.push({ text, x, y, w, h, confidence })
    }
  }
  return result
}

function prepare(canvas) {
  const { width, height } = canvas
  const longest = Math.max(width, height)
  // Upscale small captures for thin glyphs and bound memory for 4K+ images.
  const scale = Math.min(
    2,
    Math.max(1, 1600 / longest),
    4096 / longest,
    Math.sqrt(6_000_000 / (width * height)),
  )
  const image = document.createElement('canvas')
  image.width = Math.max(1, Math.round(width * scale))
  image.height = Math.max(1, Math.round(height * scale))
  const ctx = image.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, image.width, image.height)
  // Let Tesseract invert individual lines on dark cards independently.
  ctx.drawImage(canvas, 0, 0, image.width, image.height)
  return image
}

const stages = {
  'loading tesseract core': [0, 0.08],
  'initializing tesseract': [0.08, 0.12],
  'loading language traineddata': [0.12, 0.28],
  'initializing api': [0.28, 0.35],
  'recognizing text': [0.35, 0.99],
}

/** Return editable lines in original canvas pixels, with confidence from 0 to 100. */
export async function recognize(canvas, language = 'eng', onProgress = () => {}) {
  if (!['eng', 'chi_sim+eng'].includes(language)) throw new Error('Unsupported OCR language')
  if (!canvas.width || !canvas.height) throw new Error('Cannot read an empty image')
  onProgress(0)
  let last = 0
  const logger = ({ status, progress }) => {
    if (!stages[status]) return
    const [start, end] = stages[status]
    const next = Math.min(end, start + progress * (end - start))
    if (next > last) {
      last = next
      onProgress(next)
    }
  }

  const base = new URL('./ocr/', document.baseURI).href
  const codes = language === 'eng' ? 'eng' : 'eng+chi_sim'
  const workerPath = import.meta.env.SLIDEPEEL_BUNDLED
    ? ocrWorkerURL(codes)
    : base + 'worker.min.js'
  let worker
  try {
    // v7 reports some language download failures only through errorHandler.
    worker = await new Promise((resolve, reject) => {
      Tesseract.createWorker(codes, Tesseract.OEM.LSTM_ONLY, {
        workerPath,
        workerBlobURL: false,
        ...(import.meta.env.SLIDEPEEL_BUNDLED ? { cacheMethod: 'none' } : {}),
        corePath: base,
        langPath: base,
        cachePath: 'slidepeel-4.0.0_best_int',
        logger,
        errorHandler: reject,
      }).then(resolve, reject)
    })
    const image = prepare(canvas)
    await worker.setParameters({
      tessedit_pageseg_mode: Tesseract.PSM.SPARSE_TEXT,
      user_defined_dpi: '180',
    })
    async function run(input) {
      const { data } = await worker.recognize(input, {}, { blocks: true })
      return extractLines(data.blocks, canvas.width / input.width, canvas.height / input.height)
    }
    let lines = await run(image)
    const ctx = image.getContext('2d')
    const pixels = ctx.getImageData(0, 0, image.width, image.height)
    if (maskGraphics(pixels)) {
      ctx.putImageData(pixels, 0, 0)
      const small = document.createElement('canvas')
      small.width = Math.round(image.width * 0.7)
      small.height = Math.round(image.height * 0.7)
      small.getContext('2d').drawImage(image, 0, 0, small.width, small.height)
      lines = combine(lines, await run(small), canvas.height)
    }
    onProgress(1)
    return lines
  } catch (error) {
    throw error instanceof Error ? error : new Error(String(error))
  } finally {
    if (import.meta.env.SLIDEPEEL_BUNDLED) URL.revokeObjectURL(workerPath)
    await worker?.terminate()
  }
}
