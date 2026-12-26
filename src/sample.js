// A reproducible raster slide. The initial example has known regions, like a
// human correction. Re-scan runs exactly the same OCR as an imported image.
export function example() {
  const canvas = document.createElement('canvas')
  canvas.width = 1600
  canvas.height = 900
  const c = canvas.getContext('2d')
  const ink = '#152039'
  c.fillStyle = '#fff4dd'
  c.fillRect(0, 0, 1600, 900)
  c.fillStyle = '#ff5529'
  c.beginPath()
  c.arc(1347, 206, 120, 0, 2 * Math.PI)
  c.fill()
  // The poster's folded ribbon is made of elliptical cross sections.
  for (let n = 0; n < 42; n++) {
    const t = n / 41
    c.save()
    c.translate(1020 + 535 * t, 305 + 310 * Math.sin(t * 3.35))
    c.rotate(-0.45 + t * 2.7)
    c.beginPath()
    c.ellipse(0, 0, 121 + 39 * Math.sin(t * 4), 264, 0, 0, Math.PI * 2)
    c.fillStyle = t > 0.8 ? '#a598fa' : '#3433cc'
    c.fill()
    c.strokeStyle = '#fff4dd'
    c.lineWidth = 3.4
    c.stroke()
    c.restore()
  }
  c.fillStyle = ink
  c.fillRect(82, 605, 630, 3)
  c.fillRect(82, 88, 32, 32)
  const boxes = []
  const line = (text, x, y, fontSize, bold = true) => {
    c.font = (bold ? 'bold ' : '') + fontSize + 'px Arial'
    c.fillText(text, x, y)
    const m = c.measureText(text)
    boxes.push({
      x: x - m.actualBoundingBoxLeft,
      y: y - m.actualBoundingBoxAscent,
      w: m.actualBoundingBoxRight + m.actualBoundingBoxLeft,
      h: m.actualBoundingBoxAscent + m.actualBoundingBoxDescent,
      fontSize,
      bold,
      text,
      color: ink,
      confidence: 100,
    })
  }
  line('STUDIO SERIES   /   04', 140, 118, 36)
  line('Future', 70, 345, 177)
  line('Forms', 70, 511, 177)
  line('May 14, 2027', 80, 711, 59)
  line('Oslo, Norway', 80, 793, 46, false)
  return { canvas, boxes }
}

const icons = {
  upload: 'M12 15V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5',
  download: 'M12 15V3m-5 7 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  lock: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3m-4 5v2',
  github:
    'M9 21v-4c-5 1-5-2-7-3m13 7v-3.7a3 3 0 0 0-1-2.3c4.1-.5 7-2.1 7-7a5.4 5.4 0 0 0-1.6-3.8c.1-1.3 0-2.1-.5-3.2-1.5 0-3.4 1.1-4.3 1.9a13 13 0 0 0-5.2 0C8.3 2 6.8 1.2 5 1c-.5 1.2-.6 2-.5 3.2A5.4 5.4 0 0 0 3 8c0 5 3 6.6 7 7-.7.5-1 1.2-1 2',
  info: 'M22 12A10 10 0 1 1 2 12a10 10 0 1 1 20 0M12 11v5m0-9v.3',
  draw: 'M3 8V3h5m8 0h5v5M3 16v5h5m8 0h5v-5M8 9V8h8v1m-4-1v8m-2 0h4',
  scan: 'M3 8V5a2 2 0 0 1 2-2h3m8 0h3a2 2 0 0 1 2 2v3M3 16v3a2 2 0 0 0 2 2h3m8 0h3a2 2 0 0 0 2-2v-3M2 12h20M8 8h8M8 16h5',
}
export function iconsInit() {
  for (const el of document.querySelectorAll('[data-icon]')) {
    el.innerHTML =
      '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="' +
      icons[el.dataset.icon] +
      '"/></svg>'
  }
}
