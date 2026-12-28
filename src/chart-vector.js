import { palette } from './chart-deck.js'

// Rebuild from measured data, never serialize the editor or its drag targets.
export function vector({ title, rows, kind, color, series }, ceiling, aspect) {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  const colors = series ? palette(color) : [color]
  const count = rows.length / colors.length
  const measure = document.createElement('canvas').getContext('2d')
  const widthOf = (s, size = 16) => {
    measure.font = size + 'px Arial, sans-serif'
    return measure.measureText(s).width
  }
  const intervals = series ? 5 : 4
  const ticks = Array.from({ length: intervals + 1 }, (_, i) =>
    String(Number(((ceiling * i) / intervals).toPrecision(10))),
  )
  const left = Math.ceil(Math.max(...ticks.map((t) => widthOf(t))) + 44)
  const slot = Math.ceil(
    Math.max(
      85,
      ...rows.map((r) =>
        Math.max(widthOf(r.label) + 22, (widthOf(String(r.value)) + 16) * colors.length),
      ),
    ),
  )
  const width = Math.ceil(
    Math.max(
      900,
      left + count * slot + 32,
      widthOf(title, 28) + 80,
      ...(series || []).map((s) => widthOf(s) * 2 + 120),
    ),
  )
  const height = Math.round(Math.max(440, Math.min(width / Math.max(aspect, 0.65), 1000)))
  const xStep = (width - left - 32) / count
  const bottom = height - 56,
    top = series ? 132 : 96
  const y = (v) => bottom - ((bottom - top) * v) / ceiling
  const x = (i) => left + xStep * (i + 0.5)
  const add = (tag, attrs, content) => {
    const el = document.createElementNS(svg.namespaceURI, tag)
    for (const [key, val] of Object.entries(attrs)) el.setAttribute(key, String(val))
    if (content != null) el.textContent = String(content).replace(/[\x00-\x1f\ufffe\uffff]/g, ' ')
    svg.append(el)
  }
  const label = (x, y, text, opts = {}) =>
    add('text', { x, y, 'text-anchor': 'middle', fill: '#1C2B45', ...opts }, text)
  svg.setAttribute('viewBox', `0 0 ${width} ${height}`)
  svg.setAttribute('width', width)
  svg.setAttribute('height', height)
  svg.setAttribute('font-family', 'Arial, sans-serif')
  svg.setAttribute('font-size', 16)
  add('title', {}, title)
  add('rect', { width, height, fill: 'white' })
  if (title) label(width / 2, 44, title, { 'font-size': 26, 'font-weight': 600 })
  ticks.forEach((text, i) => {
    const pos = y((ceiling * i) / intervals)
    add('line', {
      x1: left,
      x2: width - 32,
      y1: pos,
      y2: pos,
      stroke: i ? '#E2E7EE' : '#718095',
    })
    label(left - 12, pos + 5, text, { 'text-anchor': 'end' })
  })
  for (let j = 0; j < colors.length; j++) {
    const fill = '#' + colors[j]
    if (series) {
      const center = width * (j ? 0.75 : 0.25)
      add('rect', {
        x: center - widthOf(series[j]) / 2 - 18,
        y: 69,
        width: 14,
        height: 14,
        fill,
      })
      label(center + 6, 82, series[j])
    }
    const data = rows.filter((_, i) => i % colors.length === j)
    if (kind === 'line')
      add('polyline', {
        points: data.map((r, i) => x(i) + ',' + y(r.value)).join(' '),
        fill: 'none',
        stroke: fill,
        'stroke-width': 3,
      })
    const w = (xStep * 0.76) / colors.length
    data.forEach((r, i) => {
      const offset = series ? ((j ? 1 : -1) * w) / 2 : 0
      const cx = x(i) + (kind === 'bar' ? offset : 0),
        cy = y(r.value)
      if (kind === 'bar')
        add('rect', {
          x: cx - w * 0.475,
          y: cy,
          width: w * 0.95,
          height: bottom - cy,
          fill,
        })
      else add('circle', { cx, cy, r: 6, fill })
      if (!j) label(x(i), bottom + 28, r.label)
      label(x(i) + offset, cy - 12, r.value, { 'font-weight': 600 })
    })
  }
  return new XMLSerializer().serializeToString(svg)
}
