const channels = [0, 1, 2, 3]
const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)))
const hex = (rgba) =>
  '#' +
  rgba
    .slice(0, 3)
    .map((c) => clamp(c).toString(16).padStart(2, '0'))
    .join('')
const median = (values) => values.sort((a, b) => a - b)[Math.floor(values.length / 2)]
const distance = (a, b) => Math.max(...channels.map((c) => Math.abs(a[c] - b[c])))

function bounds({ width, height }, { x, y, w, h } = {}) {
  if (![x, y, w, h].every(Number.isFinite) || w <= 0 || h <= 0) return null
  const left = Math.max(0, Math.floor(x)),
    top = Math.max(0, Math.floor(y))
  const right = Math.min(width, Math.ceil(x + w)),
    bottom = Math.min(height, Math.ceil(y + h))
  return left < right && top < bottom ? { left, top, right, bottom } : null
}

function pixel({ data, width }, x, y) {
  const i = 4 * (y * width + x)
  return data.subarray(i, i + 4)
}

// Fit one affine plane per channel. Centering the sample coordinates also
// works for boxes clipped against the edge of a screenshot.
function fit(points) {
  const mean = (f) => points.reduce((sum, p) => sum + f(p), 0) / points.length
  const cx = mean((p) => p.x),
    cy = mean((p) => p.y)
  const xx = mean((p) => (p.x - cx) ** 2),
    yy = mean((p) => (p.y - cy) ** 2)
  const xy = mean((p) => (p.x - cx) * (p.y - cy))
  const det = xx * yy - xy * xy
  const planes = channels.map((c) => {
    const base = mean((p) => p.value[c])
    const dx = mean((p) => (p.x - cx) * (p.value[c] - base))
    const dy = mean((p) => (p.y - cy) * (p.value[c] - base))
    return {
      base,
      sx: det > 1e-8 ? (dx * yy - dy * xy) / det : dx / (xx || 1),
      sy: det > 1e-8 ? (dy * xx - dx * xy) / det : dy / (yy || 1),
    }
  })
  return (x, y) => planes.map((p) => clamp(p.base + (x - cx) * p.sx + (y - cy) * p.sy))
}

function sampleBorder(source, { left, top, right, bottom }, excluded) {
  const points = []
  function add(x, y) {
    if (x < 0 || y < 0 || x >= source.width || y >= source.height) return
    if (!excluded?.[y * source.width + x]) points.push({ x, y, value: pixel(source, x, y) })
  }
  // Leave a two-pixel gap for antialiasing and slightly undersized OCR boxes.
  for (let d = 3; d <= 5; d++) {
    for (let x = left; x < right; x += Math.ceil((right - left) / 128)) {
      add(x, top - d)
      add(x, bottom - 1 + d)
    }
    for (let y = top; y < bottom; y += Math.ceil((bottom - top) / 128)) {
      add(left - d, y)
      add(right - 1 + d, y)
    }
  }
  return points
}

// Antialiased glyph edges lie along the segment from the local background
// to the ink color. Preserve unrelated colors inside and beside the box.
function matches(value, bg, ink) {
  let dot = 0,
    norm = 0
  for (let c = 0; c < 4; c++) {
    const v = ink[c] - bg[c]
    dot += v * (value[c] - bg[c])
    norm += v * v
  }
  if (dot <= 0) return false
  const t = Math.min(1, dot / norm)
  const tolerance = 9 + Math.sqrt(norm) * t * 0.08
  return channels.every((c) => Math.abs(value[c] - bg[c] - t * (ink[c] - bg[c])) <= tolerance)
}

function estimate(source, rect, excluded) {
  const ring = sampleBorder(source, rect, excluded)
  if (!ring.length) return null
  let clean = ring
  let backgroundAt = fit(clean)
  const error = (p) => distance(p.value, backgroundAt(p.x, p.y))
  // A neighboring character or rule can intersect the sampling ring.
  for (let pass = 0; pass < 4; pass++) {
    const limit = Math.max(4, 1.8 * median(clean.map(error)))
    const next = clean.filter((p) => error(p) <= limit)
    if (next.length === clean.length || next.length < 3) break
    clean = next
    backgroundAt = fit(clean)
  }
  const { left, right, top, bottom } = rect
  const bg = backgroundAt((left + right - 1) / 2, (top + bottom - 1) / 2)
  const changed = []
  const step = Math.ceil(Math.sqrt(((right - left) * (bottom - top)) / 8192))
  for (let y = top; y < bottom; y += step) {
    for (let x = left; x < right; x += step) {
      const value = pixel(source, x, y),
        base = backgroundAt(x, y)
      const delta = distance(value, base)
      if (delta > 7) changed.push({ value, base, delta })
    }
  }
  // Estimate ink from high-contrast strokes, excluding most edge blends.
  changed.sort((a, b) => b.delta - a.delta)
  const strokes = changed.slice(0, Math.ceil(changed.length * 0.15))
  const ink = strokes.length ? channels.map((c) => median(strokes.map((p) => p.value[c]))) : null
  const complex =
    !ink ||
    clean.length < 6 ||
    ring.filter((p) => error(p) > 15).length > 0.12 * ring.length ||
    changed.filter((p) => !matches(p.value, p.base, ink)).length > 0.16 * changed.length
  return { ink, bg, backgroundAt, complex }
}

export function analyze(source, box) {
  const rect = bounds(source, box)
  const result = rect && estimate(source, rect)
  const bg = result?.bg ?? [255, 255, 255]
  const fallback = bg[0] * 0.299 + bg[1] * 0.587 + bg[2] * 0.114 < 128 ? '#ffffff' : '#000000'
  return {
    color: result?.ink ? hex(result.ink) : fallback,
    background: hex(bg),
    complex: result?.complex ?? true,
  }
}

function paint(source, output, rect, { ink, backgroundAt, complex, bg: center }, jpeg) {
  const smooth = jpeg && !complex && distance(ink, center) >= 120
  const { left, right, top, bottom } = rect
  const { width, height } = source
  const stride = right - left + 4
  const mask = new Uint8Array(stride * (bottom - top + 4))
  function erase(x, y, halo) {
    const index = (y - top + 2) * stride + x - left + 2
    if (halo) {
      const dx = x < left ? 1 : x >= right ? -1 : 0
      const dy = y < top ? 1 : y >= bottom ? -1 : 0
      if (!mask[index + dy * stride + dx]) return
    }
    const value = pixel(source, x, y),
      bg = backgroundAt(x, y)
    if (!matches(value, bg, ink)) return
    mask[index] = smooth && distance(value, bg) > 72 ? 2 : 1
    output.set(bg, 4 * (y * width + x))
  }
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) erase(x, y, false)
  }
  // Grow only from detected strokes, leaving nearby icons and rules alone.
  for (let d = 1; d <= 2; d++) {
    for (let x = Math.max(0, left - d); x < Math.min(width, right + d); x++) {
      if (top >= d) erase(x, top - d, true)
      if (bottom + d <= height) erase(x, bottom + d - 1, true)
    }
    for (let y = Math.max(0, top - d + 1); y < Math.min(height, bottom + d - 1); y++) {
      if (left >= d) erase(left - d, y, true)
      if (right + d <= width) erase(right + d - 1, y, true)
    }
  }
  // JPEG chroma subsampling can leave pale colored dots beside a dark
  // stroke. Only smooth low-contrast residue next to confirmed strong ink,
  // inside the selected box on a simple background. Never grow this mask.
  if (!smooth) return
  for (let y = top; y < bottom; y++) {
    for (let x = left; x < right; x++) {
      const index = (y - top + 2) * stride + x - left + 2
      if (mask[index]) continue
      const value = pixel(source, x, y)
      const bg = backgroundAt(x, y)
      const delta = distance(value, bg)
      if (delta <= 2 || delta > 56 || value[3] !== bg[3]) continue
      let near = false
      for (let dy = -2; dy <= 2 && !near; dy++) {
        const start = index + dy * stride
        for (let dx = -2; dx <= 2; dx++) {
          if (mask[start + dx] === 2) {
            near = true
            break
          }
        }
      }
      if (near) output.set(bg, 4 * (y * width + x))
    }
  }
}

export function repair(source, boxes, { jpeg = false } = {}) {
  const { data, width, height } = source
  const output = new Uint8ClampedArray(data)
  const rects = boxes.map((box) => bounds(source, box)).filter(Boolean)
  const excluded = rects.length > 1 ? new Uint8Array(width * height) : null
  if (excluded) {
    for (const { left, top, right, bottom } of rects) {
      for (let y = top; y < bottom; y++) excluded.fill(1, y * width + left, y * width + right)
    }
  }
  for (const rect of rects) {
    const model = estimate(source, rect, excluded)
    if (model?.ink) paint(source, output, rect, model, jpeg)
  }
  return new ImageData(output, width, height)
}
