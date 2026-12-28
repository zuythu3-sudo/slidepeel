// Input is a white-composited, size-limited screenshot. Preserve pixel geometry:
// an OCR guess is never used as a scale or as an observed value.
export function detectBars({ width: w, height: h, data: px }) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 1 ||
    h < 1 ||
    w * h > 4e6 ||
    px.length !== w * h * 4
  )
    throw Error('Invalid raster')
  const seen = new Uint8Array(w * h),
    queue = new Int32Array(w * h),
    rects = []
  const min = Math.max(4, Math.round(Math.min(w, h) * 0.009))
  let r, g, b, tail
  function visit(i) {
    if (seen[i]) return
    const k = i * 4
    if (Math.abs(px[k] - r) > 22 || Math.abs(px[k + 1] - g) > 22 || Math.abs(px[k + 2] - b) > 22)
      return
    seen[i] = 1
    queue[tail++] = i
  }
  for (let i = 0; i < w * h; i++) {
    if (seen[i]) continue
    r = px[4 * i]
    g = px[4 * i + 1]
    b = px[4 * i + 2]
    if (Math.min(r, g, b) > 224) continue
    let x = i % w,
      y = Math.floor(i / w),
      right = x,
      bottom = y
    tail = 0
    visit(i)
    for (let p = 0; p < tail; p++) {
      const j = queue[p],
        a = j % w,
        c = Math.floor(j / w)
      x = Math.min(a, x)
      y = Math.min(c, y)
      right = Math.max(a, right)
      bottom = Math.max(c, bottom)
      if (a) visit(j - 1)
      if (a < w - 1) visit(j + 1)
      if (c) visit(j - w)
      if (c < h - 1) visit(j + w)
    }
    const width = right + 1 - x,
      height = bottom + 1 - y
    if (width >= min && height >= min && tail >= width * height * 0.86 && tail < w * h * 0.48)
      rects.push({ x, y, width, height })
  }
  // Bound pairwise grouping even on patterned backgrounds.
  const area = (a) => a.width * a.height
  const pool = rects.sort((a, b) => area(b) - area(a)).slice(0, 400)
  let best = 0,
    result = null
  for (const horizontal of [false, true]) {
    const base = (a) => (horizontal ? a.x : a.y + a.height)
    const pos = (a) => (horizontal ? a.y : a.x)
    const thickness = (a) => (horizontal ? a.height : a.width)
    const length = (a) => (horizontal ? a.width : a.height)
    const extent = horizontal ? w : h
    for (const seed of pool) {
      const tol = Math.max(2, Math.round(extent * 0.004))
      const group = pool
        .filter(
          (a) =>
            Math.abs(base(a) - base(seed)) <= tol &&
            Math.abs(thickness(a) - thickness(seed)) <= Math.max(2, thickness(seed) * 0.12),
        )
        .sort((a, b) => pos(a) - pos(b))
      if (group.length < 2 || group.length > 40 || length(seed) < extent * 0.07) continue
      const span = pos(group.at(-1)) + thickness(group.at(-1)) - pos(group[0])
      const score = group.reduce((s, a) => s + area(a), 0)
      if (span < (horizontal ? h : w) * 0.16 || score < w * h * 0.012 || score <= best) continue
      // A second aligned rectangle growing out of a segment suggests a stack.
      const stacked = group.some((a) =>
        pool.some(
          (b) =>
            a !== b &&
            Math.abs(pos(a) - pos(b)) <= tol &&
            Math.abs(thickness(a) - thickness(b)) <= tol &&
            Math.abs(base(b) - base(a) - (horizontal ? 1 : -1) * length(a)) <= tol,
        ),
      )
      if (stacked) continue
      best = score
      result = {
        horizontal,
        bars: group.map((a) => ({ ...a, length: length(a) })),
      }
    }
  }
  return result
}

export function estimate(bars, index, known, digits = 1, base = 0, tick = 0) {
  const length = tick || bars[index]?.length
  if (
    !(length > 0) ||
    !Number.isFinite(known) ||
    !Number.isFinite(base) ||
    known <= base ||
    base < 0 ||
    !Number.isInteger(digits) ||
    digits < 0 ||
    digits > 4
  )
    throw Error('Bad scale')
  return bars.map((a) =>
    a.length === length
      ? known
      : Number((base + (a.length / length) * (known - base)).toFixed(digits)),
  )
}

// Search for a long faint rule near a pointer, ignoring the interiors of bars.
export function snapTick({ data, width, height }, horizontal, position) {
  const size = horizontal ? width : height,
    span = horizontal ? height : width
  const radius = Math.max(2, Math.round(size * 0.018))
  let best = span * 0.19,
    found = position
  for (let p = Math.max(1, position - radius); p <= Math.min(size - 2, position + radius); p++) {
    let score = 0
    const stride = horizontal ? 4 : 4 * width
    for (let i = 0; i < span; i++) {
      const k = 4 * (horizontal ? i * width + p : p * width + i)
      if (data[k] < data[k - stride] - 7 || data[k] < data[k + stride] - 7) score++
    }
    score *= 1 - Math.abs(p - position) / (radius * 2)
    if (score > best) {
      best = score
      found = p
    }
  }
  return found
}

export function csv(rows, series) {
  const quote = (s) => '"' + (/^[\s]*[=+@-]/.test(s) ? "'" : '') + s.replaceAll('"', '""') + '"'
  if (series) {
    const lines = ['Category,' + series.map(quote).join(',')]
    for (let i = 0; i < rows.length; i += 2)
      lines.push([quote(rows[i].label), rows[i].value, rows[i + 1].value].join(','))
    return '\uFEFF' + lines.join('\r\n') + '\r\n'
  }
  return (
    '\uFEFFCategory,Value\r\n' +
    rows.map((a) => quote(a.label) + ',' + a.value).join('\r\n') +
    '\r\n'
  )
}
