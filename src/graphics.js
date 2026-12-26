// Dense illustrations can turn into giant glyphs in sparse OCR. On slides
// with a solid background, create a second pass without those objects.
// This mask never affects the exported background.
export function maskGraphics({ width: w, height: h, data }) {
  const count = w * h
  const colors = new Map()
  let mode,
    votes = 0
  for (let k = 0; k < count; k += 13) {
    const i = k * 4
    const rgb = (data[i] << 16) | (data[i + 1] << 8) | data[i + 2]
    const n = (colors.get(rgb) ?? 0) + 1
    colors.set(rgb, n)
    if (n > votes) {
      mode = rgb
      votes = n
    }
  }
  if (votes * 13 < count * 0.35) return false
  const r = mode >> 16,
    g = (mode >> 8) & 255,
    b = mode & 255
  const ink = new Uint8Array(count)
  for (let k = 0; k < count; k++) {
    const i = k * 4
    if (Math.max(Math.abs(data[i] - r), Math.abs(data[i + 1] - g), Math.abs(data[i + 2] - b)) > 26)
      ink[k] = 1
  }
  const queue = new Uint32Array(count)
  let end = 0,
    removed = 0
  function visit(i) {
    if (ink[i]) {
      ink[i] = 0
      queue[end++] = i
    }
  }
  for (let k = 0; k < count; k++) {
    if (!ink[k]) continue
    end = 0
    visit(k)
    for (let j = 0; j < end; j++) {
      const p = queue[j],
        x = p % w
      // Treat narrow gaps in a pattern as part of one object.
      for (let gap = 1; gap <= 5; gap++) {
        if (x >= gap) visit(p - gap)
        if (x + gap < w) visit(p + gap)
        if (p >= w * gap) visit(p - w * gap)
        if (p + w * gap < count) visit(p + w * gap)
      }
    }
    if (end < count * 0.017) continue
    removed += end
    for (let j = 0; j < end; j++) {
      const i = 4 * queue[j]
      data[i] = r
      data[i + 1] = g
      data[i + 2] = b
    }
  }
  return removed > count * 0.035
}

function overlap(a, b) {
  const dx = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)
  const dy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y)
  return dx > 0 && dy > 0 && dx * dy > Math.min(a.w * a.h, b.w * b.h) * 0.48
}

export function combine(primary, secondary, height) {
  const result = []
  const candidates = [...primary, ...secondary]
    .filter((a) => a.h < height * 0.4 || /[\p{Letter}\d]/u.test(a.text))
    .sort((a, b) => b.confidence - a.confidence || a.h - b.h)
  for (const line of candidates) {
    if (!result.some((x) => overlap(x, line))) result.push(line)
  }
  return result.sort((a, b) => a.y - b.y || a.x - b.x)
}
