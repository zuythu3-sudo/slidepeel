import { analyze, repair } from './repair.js'
import { typography } from './deck.js'

export function canvasOf(width, height) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  return canvas
}

export async function readImage(blob) {
  const image = await createImageBitmap(blob)
  try {
    const { width: w, height: h } = image
    if (Math.min(w, h) < 32 || w * h > 32_000_000 || Math.max(w / h, h / w) > 9)
      throw new Error('Invalid size')
    const scale = Math.min(1, 2560 / Math.max(w, h), Math.sqrt(4e6 / (w * h)))
    const canvas = canvasOf(Math.round(w * scale), Math.round(h * scale))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
    return canvas
  } finally {
    image.close()
  }
}

export function layer(page, region) {
  const stats = analyze(page.source, region)
  const bold = region.bold ?? region.h >= page.height * 0.045
  const { fontSize } = typography({ ...region, bold })
  const defaults = { color: region.color ?? stats.color, bold, fontSize, text: region.text }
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
export const cleaned = (page) => repair(page.source, active(page))

export function exportPage(page) {
  const { width, height } = page
  const canvas = canvasOf(width, height)
  canvas.getContext('2d').putImageData(cleaned(page), 0, 0)
  const background = canvas.toDataURL('image/png')
  canvas.width = 0
  return { width, height, background, boxes: active(page) }
}

export function paintText(ctx, box) {
  const { fontFamily, fontSize, bold } = typography(box)
  ctx.font = (bold ? 'bold ' : '') + fontSize + 'px "' + fontFamily + '"'
  const m = ctx.measureText(box.text)
  ctx.fillStyle = box.color
  ctx.fillText(
    box.text,
    box.x,
    box.y + (box.h + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2,
  )
  return m.width
}
