import { active, canvasOf, cleaned, paintText } from './model.js'

const type = 'image/png'

// Render the edited page even when the preview is showing the original.
export async function snapshot(page) {
  const canvas = canvasOf(page.width, page.height)
  try {
    const ctx = canvas.getContext('2d')
    ctx.putImageData(cleaned(page), 0, 0)
    for (const box of active(page)) paintText(ctx, box)
    return await new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob)
        else reject(new Error('Could not encode the slide as PNG.'))
      }, type)
    })
  } finally {
    canvas.width = 0
  }
}

export async function downloadPng(page, index = 0) {
  const image = await snapshot(page)
  const link = document.createElement('a')
  const url = URL.createObjectURL(image)
  link.href = url
  link.download = `SlidePeel-${index + 1}.png`
  document.body.append(link)
  try {
    link.click()
  } finally {
    link.remove()
    setTimeout(() => URL.revokeObjectURL(url), 30_000)
  }
}

export async function copyPng(page) {
  if (!navigator.clipboard?.write || typeof ClipboardItem !== 'function') {
    throw new Error('This browser cannot copy images.')
  }
  // Start the write during the click. The browser can await the PNG while we render.
  const image = Promise.resolve().then(() => snapshot(page))
  let item
  try {
    item = new ClipboardItem({ [type]: image })
  } catch {
    // Older implementations only accept a Blob.
    item = new ClipboardItem({ [type]: await image })
  }
  await Promise.all([image, navigator.clipboard.write([item])])
}
