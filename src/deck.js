const PPTX_TYPE = 'application/vnd.openxmlformats-officedocument.presentationml.presentation'
const CJK = /[\p{Script=Han}\u3000-\u303f\uff01-\uff60]/u
const CHINESE_FONT = 'Microsoft YaHei'
let context

// OCR reports the ink bounds. Estimate the font's em size using both the
// string's advance width and its visible height, without measuring each glyph.
function estimateSize({ text, w, h }, family, bold) {
  let width = 0
  let height = family === CHINESE_FONT ? 0.9 : 0.73
  if (typeof document !== 'undefined') {
    context ??= document.createElement('canvas').getContext('2d')
  }
  if (context) {
    context.font = (bold ? 'bold ' : '') + '100px "' + family + '"'
    const m = context.measureText(text)
    width = m.width / 100
    height = (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 100 || height
  } else {
    for (const char of text) {
      width += CJK.test(char) ? 1 : /[ilI.,! ]/.test(char) ? 0.28 : 0.56
    }
  }
  // Very short ink bounds (e.g. dashes) are poor predictors of line height.
  const size = Math.min(w / (width || 1), h / Math.max(height, 0.55))
  return Math.max(1, Math.round(size * 10) / 10)
}

export function typography(box) {
  const fontFamily = CJK.test(box.text) ? CHINESE_FONT : 'Arial'
  const bold = Boolean(box.bold)
  const fontSize =
    Number.isFinite(box.fontSize) && box.fontSize > 0
      ? box.fontSize
      : estimateSize(box, fontFamily, bold)
  return { fontSize, bold, fontFamily }
}

function addPage(pptx, page, width, height, fullSlide) {
  const slide = pptx.addSlide()
  // Every page has its own inches-per-source-pixel transform. Apply it to
  // both layers so changing aspect ratio never moves the labels off the art.
  const scale = Math.min(width / page.width, height / page.height)
  // Office rounds the raster size of a picture presentation to whole pixels.
  // For a validated deck, retain the original edge-to-edge picture geometry
  // even when the first slide was edited and has rounded pixel dimensions.
  const w = fullSlide ? width : page.width * scale
  const h = fullSlide ? height : page.height * scale
  const scaleX = w / page.width
  const scaleY = h / page.height
  const x = (width - w) / 2
  const y = (height - h) / 2
  // Unedited picture slides keep the source pixels and placement separately.
  // The selected slides already have their margins baked into the canvas.
  const rect = page.frame
    ? { x: page.frame.x * w, y: page.frame.y * h, w: page.frame.w * w, h: page.frame.h * h }
    : { x, y, w, h }
  slide.addImage({ data: page.background, objectName: 'Background', ...rect })

  for (const box of page.boxes) {
    // Strip XML control characters and keep each OCR line in one paragraph.
    const text = box.text.replace(/[\r\n\t]+/g, ' ').replace(/[\x00-\x1f\ufffe\uffff]/g, '')
    if (!text.trim()) continue
    const { fontSize, fontFamily, bold } = typography(box)
    slide.addText(text, {
      isTextBox: true,
      x: x + box.x * scaleX,
      y: y + box.y * scaleY,
      w: box.w * scaleX,
      h: box.h * scaleY,
      margin: 0,
      wrap: false,
      align: 'left',
      valign: 'middle',
      fontFace: fontFamily,
      lang: fontFamily === CHINESE_FONT ? 'zh-CN' : 'en-US',
      fontSize: Math.max(1, fontSize * scale * 72),
      bold,
      color: box.color.replace(/^#/, ''),
    })
  }
}

export async function buildDeck(slides, sourceLayout) {
  if (!slides.length) throw new Error('Add a slide before exporting.')
  for (const page of slides) {
    if (![page.width, page.height].every((n) => Number.isFinite(n) && n > 0)) {
      throw new Error('Invalid slide dimensions.')
    }
    if (!/^data:image\/(png|jpeg);base64,/i.test(page.background)) {
      throw new Error('Expected a local PNG or JPEG background.')
    }
  }

  const { default: PptxGenJS } = await import('pptxgenjs')
  const pptx = new PptxGenJS()
  pptx.author = 'SlidePeel'
  pptx.title = 'SlidePeel'
  // A complete picture deck already has physical dimensions in EMU.
  // Preserve them so both the slide and its insets survive a round trip.
  const first = sourceLayout ?? slides[0]
  const emu = 914400
  const originalSize =
    sourceLayout && [first.width, first.height].every((n) => n >= emu && n <= 56 * emu)
  const scale = originalSize ? 1 / emu : 40 / 3 / Math.max(first.width, first.height)
  const width = first.width * scale
  const height = first.height * scale
  pptx.defineLayout({ name: 'Source', width, height })
  pptx.layout = 'Source'
  for (const page of slides) addPage(pptx, page, width, height, Boolean(sourceLayout))

  const bytes = await pptx.write({ outputType: 'arraybuffer' })
  return new Blob([bytes], { type: PPTX_TYPE })
}
