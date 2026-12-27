import { analyze, repair } from './repair.js'
import { typography } from './deck.js'

const jpegSources = new WeakSet()

export function canvasOf(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export async function readImage(blob, frame, maxEdge = 2560) {
  const image = await createImageBitmap(blob)
  try {
    const { width: w, height: h } = image
    if (Math.min(w, h) < 32 || w * h > 32_000_000 || Math.max(w / h, h / w) > 9)
      throw new Error('Invalid size')
    const { x, y, w: fw, h: fh } = frame ?? { x: 0, y: 0, w: 1, h: 1 }
    const width = w / fw
    const height = frame ? width / frame.ratio : h
    const scale = Math.min(1, maxEdge / Math.max(width, height), Math.sqrt(4e6 / (width * height)))
    const canvas = canvasOf(Math.round(width * scale), Math.round(height * scale))
    if (blob.type === 'image/jpeg') jpegSources.add(canvas)
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, x * canvas.width, y * canvas.height, fw * canvas.width, fh * canvas.height)
    return canvas
  } finally {
    image.close()
  }
}

export function layer(page, region) {
  const stats = analyze(page.source, region)
  const bold = region.bold ?? region.h >= page.height * 0.045
  const { fontSize } = typography({ ...region, bold })
  const { x, y, w, h } = region
  const defaults = {
    x,
    y,
    w,
    h,
    color: region.color ?? stats.color,
    bold,
    fontSize,
    text: region.text,
  }
  return { ...region, ...defaults, defaults, complex: stats.complex, enabled: true }
}

export function makePage(canvas, name, regions, sample = false) {
  const { width, height } = canvas
  const source = canvas.getContext('2d').getImageData(0, 0, width, height)
  const page = { canvas, source, name, width, height, sample, selected: sample ? 3 : 0 }
  page.boxes = regions.map((r) => layer(page, r))
  return page
}

export const active = (page) => page.boxes.filter((box) => box.enabled)
// The source ink stays where it was when the replacement is dragged away.
export const cleaned = (page) =>
  repair(
    page.source,
    active(page).map((box) => box.defaults),
    { jpeg: jpegSources.has(page.canvas) },
  )

export function exportPage(page) {
  const { width, height } = page
  const canvas = canvasOf(width, height)
  canvas.getContext('2d').putImageData(cleaned(page), 0, 0)
  const background = canvas.toDataURL('image/png')
  canvas.width = 0
  return { width, height, background, boxes: active(page) }
}

// The replacement can be taller or wider than its original OCR rectangle.
// Preserve the rectangle as a handle while also keeping the ink on the page.
export function textLayout(ctx, box) {
  const { fontFamily, fontSize, bold } = typography(box)
  ctx.font = (bold ? 'bold ' : '') + fontSize + 'px "' + fontFamily + '"'
  const m = ctx.measureText(box.text)
  const extra = Math.ceil(
    Math.max(0, (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent - box.h) / 2),
  )
  return {
    width: m.width,
    baseline: (box.h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
    minX: Math.ceil(Math.max(0, m.actualBoundingBoxLeft)),
    maxX: Math.floor(ctx.canvas.width - Math.max(box.w, m.actualBoundingBoxRight)),
    minY: extra,
    maxY: ctx.canvas.height - box.h - extra,
  }
}

export function paintText(ctx, box) {
  const layout = textLayout(ctx, box)
  ctx.fillStyle = box.color
  ctx.fillText(box.text, box.x, box.y + layout.baseline)
  return layout
}
