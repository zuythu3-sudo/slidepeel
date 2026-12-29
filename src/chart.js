import { detectBars, estimate, csv, snapTick } from './chart-scan.js'
import { theme, exportChart, workbook, palette } from './chart-deck.js'
import { vector } from './chart-vector.js'
import pairedImage from '../examples/paired/sales-costs.png?inline'
const $ = (id) => document.getElementById(id)
const source = document.createElement('canvas'),
  scan = $('scan')
let zh = (new URLSearchParams(location.search).get('lang') || navigator.language).startsWith('zh')
let tick = 0,
  previousScale = null,
  calibration = null
let detected,
  sample,
  rows = [],
  original = [],
  active,
  ready = false,
  show = true,
  drag,
  ceiling,
  color = theme[0],
  kind = 'bar',
  ticket = 0,
  downloaded = false
const tr = (en, cn) => (zh ? cn : en)
const limit = 1e12
const scaleFields = ['ref', 'known', 'base', 'precision']
const paired = () => $('pair').checked
const seriesNames = () => [$('first').value.trim(), $('second').value.trim()]
const category = (i) => (paired() ? rows[i - (i % 2)].group : rows[i].label)
const valid = () =>
  ready &&
  (!paired() || (seriesNames().every(Boolean) && new Set(seriesNames()).size === 2)) &&
  rows.every(
    (r, i) => category(i).trim() && Number.isFinite(r.value) && r.value >= 0 && r.value <= limit,
  )
function err(message = '') {
  $('error').hidden = !message
  $('error').textContent = message
}
function save(blob, name) {
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'SlidePeel-' + name
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
function lang() {
  document.documentElement.lang = zh ? 'zh-CN' : 'en'
  document.title =
    tr('Screenshot to editable PowerPoint chart', '截图转可编辑的 PowerPoint 图表') + ' · SlidePeel'
  for (const el of document.querySelectorAll('[data-zh]')) {
    el.dataset.en ??= el.textContent
    el.textContent = zh ? el.dataset.zh : el.dataset.en
  }
  $('locale').textContent = tr('中文', 'English')
  $('brand').href = 'https://zuythu3-sudo.github.io/slidepeel/?lang=' + (zh ? 'zh' : 'en')
  $('plot').setAttribute('aria-label', tr('Editable chart', '可编辑图表'))
  $('scan').setAttribute('aria-label', tr('Original image with measured bars', '原图和识别边框'))
  $('title').setAttribute('aria-label', tr('Chart title', '图表标题'))
  $('precision').setAttribute('aria-label', tr('Precision', '小数位数'))
}
function paintSource() {
  const c = scan.getContext('2d')
  c.drawImage(source, 0, 0)
  if (!show) return
  const unit = Math.max(1, Math.max(source.width, source.height) / 400)
  const b = detected.bars[0]
  c.lineWidth = unit * 2
  c.beginPath()
  c.strokeStyle = '#008c70'
  const last = detected.bars.at(-1)
  if (detected.horizontal) {
    c.moveTo(b.x, b.y - unit * 6)
    c.lineTo(b.x, last.y + last.height + unit * 6)
  } else {
    c.moveTo(b.x - unit * 6, b.y + b.height)
    c.lineTo(last.x + last.width + unit * 6, b.y + b.height)
  }
  c.stroke()
  if (tick) {
    c.beginPath()
    c.lineWidth = unit * 1.5
    c.strokeStyle = '#ef6926'
    if (detected.horizontal) {
      c.moveTo(b.x + tick, 0)
      c.lineTo(b.x + tick, scan.height)
    } else {
      c.moveTo(0, b.y + b.height - tick)
      c.lineTo(scan.width, b.y + b.height - tick)
    }
    c.stroke()
  }
  detected.bars.forEach(({ x, y, width: w, height: h }, i) => {
    const isRef = !tick && i === Number($('ref').value)
    c.lineWidth = (i === active ? 2.4 : 1.25) * unit
    c.strokeStyle = i === active ? '#ef6926' : isRef ? '#6244ed' : '#17b9a2'
    c.strokeRect(x, y, w, h)
    if (i === active || isRef) {
      c.fillStyle = i === active ? '#fa7c29' : '#6244ed'
      c.fillRect(x, y, w, h)
      if (w > unit * 14 && h > unit * 14) {
        c.fillStyle = 'white'
        c.font = 'bold ' + unit * 11 + 'px Arial'
        c.textAlign = 'center'
        c.fillText('#' + (i + 1), x + w / 2, y + h / 2 + unit * 4)
      }
    }
  })
}
function newDemo() {
  ticket++
  const c = document.createElement('canvas')
  c.width = 840
  c.height = 438
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.fillStyle = '#22304d'
  ctx.font = 'bold 28px Arial'
  ctx.fillText('Workshop registrations', 36, 48)
  ctx.font = '20px Arial'
  ctx.textAlign = 'center'
  for (let i = 0; i <= 4; i++) {
    ctx.fillStyle = '#e5e9f1'
    ctx.fillRect(86, 375 - i * 72, 717, 2)
    ctx.fillStyle = '#64718b'
    ctx.fillText(i * 20, 52, 382 - i * 72)
  }
  const labels = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun']
  ;[35, 45, 40, 65, 55, 80].forEach((v, i) => {
    const x = 111 + i * 119,
      h = v * 3.6
    ctx.fillStyle = '#587ba6'
    ctx.fillRect(x, 375 - h, 70, h)
    ctx.fillStyle = '#344662'
    ctx.fillText(labels[i], x + 35, 410)
    ctx.fillText(v, x + 35, 366 - h)
  })
  load(c, labels, 'single')
}
async function pairedDemo() {
  const job = ++ticket
  const image = new Image()
  image.src = pairedImage
  try {
    await image.decode()
    if (job !== ticket) return
    const c = document.createElement('canvas')
    c.width = image.naturalWidth
    c.height = image.naturalHeight
    c.getContext('2d').drawImage(image, 0, 0)
    load(c, ['Jan', 'Feb', 'Mar'], 'pairs')
  } catch {
    if (job === ticket) {
      newDemo()
      err(tr('Paired sample could not load.', '双组示例未能加载。'))
    }
  }
}
function load(canvas, names, demo = null) {
  const raw = detectBars(canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height))
  const grouped = demo === 'pairs'
  if (demo && raw?.bars.length !== 6) throw Error('Unexpected demo bar count')
  if (!raw) {
    err(
      tr(
        'Could not isolate a set of solid bars. Crop to one chart with a common baseline. The previous chart is unchanged.',
        '未能找到同一基线上的实色柱。请裁到只剩一张图表再试。下方保留之前的图表。',
      ),
    )
    return
  }
  err()
  detected = raw
  previousScale = null
  calibration = null
  tick = 0
  sample = demo
  drag = null
  active = undefined
  show = true
  source.width = scan.width = canvas.width
  source.height = scan.height = canvas.height
  source.getContext('2d').drawImage(canvas, 0, 0)
  const bars = raw.bars
  const longest = bars.reduce((n, b, i) => (b.length > bars[n].length ? i : n), 0)
  $('pairing').hidden = sample === 'single' || bars.length < 4 || bars.length % 2 !== 0
  $('pair').checked = grouped
  $('first').value = grouped ? 'Sales' : 'A'
  $('second').value = grouped ? 'Costs' : 'B'
  if (sample) color = grouped ? theme[3] : theme[0]
  rows = bars.map((b, i) => ({
    label: grouped ? String(i + 1) : names?.[i] || String(i + 1),
    group: grouped ? names[Math.floor(i / 2)] : String(1 + Math.floor(i / 2)),
    value: b.length,
  }))
  original = rows.map((r) => r.value)
  $('ref').replaceChildren(...rows.map((_, i) => new Option('#' + (i + 1), String(i))))
  $('ref').value = String(longest)
  $('known').value = grouped ? '6' : sample ? '80' : ''
  $('base').value = '0'
  $('precision').value = sample ? '0' : '1'
  $('title').value = grouped
    ? tr('Sales and costs', '销售额与成本')
    : sample
      ? tr('Workshop registrations', '工作坊报名人数')
      : tr('Chart', '图表')
  ready = false
  downloaded = false
  kind = 'bar'
  if (sample) recompute()
  else refresh()
}
function recompute() {
  const k = $('known').valueAsNumber,
    b = $('base').valueAsNumber,
    i = Number($('ref').value),
    d = Number($('precision').value)
  if (!Number.isFinite(b) || b < 0 || !(k > b && k <= limit)) {
    err(
      tr(
        'Set the reference higher than the baseline. Use nonnegative values up to 1 trillion.',
        '已知值须高于基线，且两者均在 0 至 1 万亿内。',
      ),
    )
    $('known').focus()
    return
  }
  const values = estimate(detected.bars, i, k, d, b, tick)
  if (values.some((v) => v > limit)) {
    err(tr('Values exceed the supported range.', '推算值超过范围。'))
    return
  }
  calibration = { tick, ref: i, known: k, base: b, digits: d }
  previousScale = null
  original = values
  rows.forEach((r, j) => (r.value = values[j]))
  ready = true
  downloaded = false
  err()
  refresh()
}
function cancelScale() {
  const { tick: old, ref, known, base, digits } = calibration
  $('ref').querySelector('option[value="-1"]')?.remove()
  if (old) $('ref').append(new Option('', '-1'))
  tick = old
  $('ref').value = String(ref)
  $('known').value = known
  $('base').value = base
  $('precision').value = String(digits)
  original = previousScale.original
  rows.forEach((r, i) => (r.value = previousScale.values[i]))
  previousScale = null
  ready = true
  err()
  refresh()
}
function invalidate() {
  if (ready) previousScale = { original, values: rows.map((r) => r.value) }
  ready = false
  downloaded = false
  original = detected.bars.map((a) => a.length)
  rows.forEach((r, i) => (r.value = original[i]))
  refresh()
}
async function fromFile(file) {
  const job = ++ticket
  if (
    !file ||
    !['image/png', 'image/jpeg', 'image/webp'].includes(file.type) ||
    file.size > 20 * 1024 * 1024
  ) {
    err(
      tr(
        'Choose a PNG, JPEG or WebP up to 20 MB. Previous chart unchanged.',
        '请选择 20 MB 以内的 PNG、JPEG 或 WebP。原图表未改变。',
      ),
    )
    return
  }
  let bitmap
  try {
    bitmap = await createImageBitmap(file)
    if (job !== ticket) return
    const s = Math.min(1, 2000 / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.max(1, Math.round(bitmap.width * s))
    canvas.height = Math.max(1, Math.round(bitmap.height * s))
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    load(canvas)
  } catch {
    if (job === ticket)
      err(tr('Unreadable image. The previous chart is unchanged.', '无法读取图片，原图表未改变。'))
  } finally {
    bitmap?.close()
  }
}
function refresh() {
  $('series').hidden = !paired()
  $('cells').classList.toggle('pairs', paired())
  $('ruler').hidden = !tick
  $('distance').textContent = tr('Reference height', '距基线') + ' · ' + tick + ' px'
  if (tick) $('ref').selectedOptions[0].textContent = tr('Axis tick', '刻度线')
  const n = rows.length
  $('marks').textContent = show ? tr('Hide outlines', '隐藏标记') : tr('Show outlines', '显示标记')
  $('count').textContent = tr(n + ' bars found', '识别出 ' + n + ' 根柱子')
  $('help').textContent =
    (sample
      ? tr('Sample with supplied names and scale. ', '示例已提供分类名和标尺。')
      : tr('Check the count. Labels start as numbers. ', '请核对柱数，分类名默认用序号。')) +
    tr(
      'Click a bar or a gridline outside it. Paste or drop a new image here.',
      '点击柱子或柱子外的刻度线设为参照。可拖入或粘贴新截图。',
    )
  $('info').textContent = ready
    ? tr(
        'Estimates from bar lengths. Recalculating resets edited values. Check the numbers before sharing.',
        '按柱长估算，可能有像素误差。重新计算会覆盖改动，分享前请核对数值。',
      )
    : tr(
        'Type the reference value, then recalculate. Preview shows pixel lengths until calibrated.',
        '请输入参照位置的已知值再重算。校准前预览显示的是像素长度。',
      )
  $('apply').textContent = ready ? tr('Recalculate', '根据原图重算') : tr('Set scale', '应用标尺')
  $('try').hidden = !ready
  $('restore').disabled = !ready && !previousScale
  $('restore').textContent = previousScale
    ? tr('Cancel calibration', '取消校准')
    : tr('Reset values', '还原数值')
  $('tools').firstElementChild.textContent = paired()
    ? tr(
        'Check order in each pair. Paste category, A, B in the first cell.',
        '核对每组顺序。首格可粘贴分类、A、B 三列。',
      )
    : tr('Paste two columns starting in a label cell', '选中分类名后可粘贴表格的两列')
  $('cells').replaceChildren(
    ...rows.map((r, i) => {
      const cell = document.createElement('div')
      cell.className = 'cell'
      const label = document.createElement('input'),
        val = document.createElement('input')
      label.value = category(i)
      label.hidden = paired() && i % 2 === 1
      label.maxLength = 60
      label.required = true
      val.type = 'number'
      val.step = 'any'
      val.required = true
      val.min = 0
      val.max = limit
      val.value = r.value
      val.disabled = !ready
      label.setAttribute('aria-label', tr('Label ', '分类 ') + (paired() ? i / 2 + 1 : i + 1))
      val.setAttribute('aria-label', tr('Value ', '数值 ') + (i + 1))
      for (const input of [label, val]) {
        input.onfocus = () => {
          active = i
          draw()
          input.select()
        }
        input.oninput = () => {
          if (input === label) r[paired() ? 'group' : 'label'] = label.value
          r.value = val.valueAsNumber
          downloaded = false
          draw()
        }
      }
      label.onpaste = (e) => {
        const text = e.clipboardData.getData('text/plain').trimEnd()
        if (!text.includes('\t') && !text.includes('\n')) return
        e.preventDefault()
        const parts = text.split(/\r?\n/).map((l) => l.split('\t'))
        const step = paired() ? 2 : 1
        if (
          parts.length * step + i > rows.length ||
          parts.some(
            (p) =>
              !p[0].trim() ||
              p[0].length > 60 ||
              (p.length !== 1 && p.length !== step + 1) ||
              p
                .slice(1)
                .some((v) => !ready || !v.trim() || !(Number(v) >= 0 && Number(v) <= limit)),
          )
        ) {
          err(
            paired()
              ? tr(
                  'Paste category names or three columns with both values.',
                  '请粘贴分类名或分类和两个数值共三列。',
                )
              : tr(
                  'Check the scale, row count and numbers. Paste names or two columns.',
                  '请核对标尺、行数和数值，可粘贴分类名或两列数据。',
                ),
          )
          return
        }
        parts.forEach(([name, ...values], j) => {
          const index = i + j * step
          rows[index][paired() ? 'group' : 'label'] = name.trim()
          values.forEach((v, k) => (rows[index + k].value = Number(v)))
        })
        downloaded = false
        err()
        refresh()
      }
      cell.append(label, val)
      return cell
    }),
  )
  draw()
}

const plot = $('plot')
const mid = (i) => 48 + (544 * (paired() ? i - (i % 2) + 1 : i + 0.5)) / rows.length
const x = (i) => mid(i) + (paired() && kind === 'bar' ? ((i % 2 ? 1 : -1) * 180) / rows.length : 0)
const y = (value) => 207 - (170 * value) / ceiling
function node(tag, attrs, text) {
  const el = document.createElementNS('http://www.w3.org/2000/svg', tag)
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  if (text !== undefined) el.textContent = text
  plot.append(el)
  return el
}
function draw() {
  paintSource()
  const vals = rows.map((r) =>
    Number.isFinite(r.value) && r.value <= limit && r.value >= 0 ? r.value : 0,
  )
  const max = Math.max(0.0001, ...vals)
  const intervals = paired() ? 5 : 4
  if (!drag) {
    const raw = (max * 1.12) / intervals
    const magnitude = 10 ** Math.floor(Math.log10(raw))
    const step = [1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].find((n) => n * magnitude >= raw) * magnitude
    ceiling = step * intervals
  }
  const size = Math.min(55, 320 / rows.length),
    font = rows.length > 12 ? 11 : 14
  plot.replaceChildren()
  for (let i = 0; i <= intervals; i++) {
    const v = (ceiling * i) / intervals
    node('line', {
      x1: 48,
      x2: 592,
      y1: y(v),
      y2: y(v),
      stroke: i ? '#e6e8ef' : '#b3bbcb',
    })
    node(
      'text',
      {
        x: 40,
        y: y(v) + 5,
        'text-anchor': 'end',
        fill: '#798194',
        'font-size': 12,
      },
      Intl.NumberFormat('en', {
        notation: 'compact',
        maximumFractionDigits: 2,
      }).format(v),
    )
  }
  const colors = paired() ? palette(color) : [color]
  for (const [j, ink] of colors.entries()) {
    $('series').children[j].firstElementChild.style.backgroundColor = '#' + ink
    if (kind === 'line')
      node('polyline', {
        points: vals
          .map((v, i) => x(i) + ',' + y(v))
          .filter((_, i) => i % colors.length === j)
          .join(' '),
        fill: 'none',
        stroke: '#' + ink,
        'stroke-linejoin': 'round',
        'stroke-width': 3,
      })
  }
  const cells = $('cells').children
  let changes = 0
  vals.forEach((v, i) => {
    const color = colors[i % colors.length]
    cells[i].style.setProperty('--series', '#' + color)
    cells[i].lastChild.setAttribute(
      'aria-label',
      paired() ? seriesNames()[i % 2] + ' · ' + category(i) : tr('Value ', '数值 ') + (i + 1),
    )
    const changed = original[i] !== rows[i].value
    if (changed) changes++
    cells[i].classList.toggle('active', active === i)
    cells[i].classList.toggle('changed', changed)
    const cx = x(i),
      cy = y(v)
    if (kind === 'bar')
      node('rect', {
        x: cx - size / 2,
        y: cy,
        width: size,
        height: 207 - cy,
        rx: Math.min(5, size / 7),
        fill: '#' + color,
        opacity: active === i || changed ? 1 : 0.83,
      })
    else
      node('circle', {
        cx,
        cy,
        r: active === i ? 8 : 6,
        fill: '#' + color,
        stroke: 'white',
        'stroke-width': 2,
      })
    if (active === i || rows.length <= 14)
      node(
        'text',
        {
          x:
            paired() && kind === 'line'
              ? cx + (i % 2 ? 1 : -1) * Math.min(17, 180 / rows.length)
              : cx,
          y: cy - 10,
          'font-size': font,
          'text-anchor': 'middle',
          'font-weight': 670,
          fill: changed ? '#' + color : '#27334d',
        },
        String(v),
      )
    if (
      i % colors.length === 0 &&
      ((i / colors.length) % Math.ceil(rows.length / (12 * colors.length)) === 0 ||
        (active != null && mid(active) === mid(i)))
    ) {
      const chars = Math.max(
        2,
        Math.floor(((/[\u4e00-\u9fff]/.test(category(i)) ? 33 : 60) * colors.length) / rows.length),
      )
      const label = category(i)
      node(
        'text',
        {
          x: mid(i),
          y: 228,
          'font-size': font,
          'text-anchor': 'middle',
          fill: active === i ? '#' + color : '#596382',
        },
        label.length > chars ? label.slice(0, chars) + '…' : label,
      )
    }
    if (ready) {
      const hit = node('rect', {
        x: paired() ? mid(i) + (i % 2 ? 0 : -520) / rows.length : cx - 260 / rows.length,
        y: 14,
        width: 520 / rows.length,
        height: 202,
        fill: 'transparent',
        'data-index': i,
      })
      const tooltip = document.createElementNS(plot.namespaceURI, 'title')
      tooltip.textContent =
        category(i) + ' · ' + (paired() ? seriesNames()[i % 2] + ' · ' : '') + rows[i].value
      hit.append(tooltip)
    }
  })
  for (const c of $('swatches').children)
    c.setAttribute('aria-pressed', String(c.dataset.color === color))
  for (const k of ['line', 'bar']) $(k).setAttribute('aria-pressed', String(k === kind))
  const pos = active ?? vals.indexOf(Math.max(...vals))
  const diff = active != null && rows[pos].value !== original[pos] && valid()
  $('tip').textContent = !ready
    ? tr('Pixel lengths · set scale to export', '像素长度 · 请先校准再导出')
    : diff
      ? category(pos) +
        (paired() ? ' · ' + seriesNames()[pos % 2] : '') +
        '  ' +
        original[pos] +
        ' → ' +
        rows[pos].value
      : changes
        ? tr(changes + ' changed · drag to adjust', changes + ' 项已修改 · 拖动继续调整')
        : tr('Drag up or down, or edit a cell', '上下拖动图形，或直接修改表格')
  $('try').textContent =
    sample === 'pairs' && paired()
      ? (category(2) === 'Feb' && seriesNames()[0] === 'Sales'
          ? tr('Feb Sales → ', '二月销售额 → ')
          : tr('Bar 3 → ', '第 3 根 → ')) + (rows[2].value === 7 ? 4 : 7)
      : sample === 'single'
        ? tr('Try June → ', '试改六月 → ') + (rows[5].value === 45 ? 80 : 45)
        : tr('Round values', '取整')
  for (const format of ['svg', 'csv', 'xlsx', 'pptx']) $(format).disabled = !valid()
  $('result').textContent = downloaded
    ? tr('File ready', '已生成文件')
    : tr('Native chart + embedded Excel data', '原生图表 + 内嵌 Excel 数据')
  $('how').textContent = !ready
    ? tr('Calibrate the source before exporting.', '先用原图中的已知数值校准。')
    : !valid()
      ? tr(
          'Check labels, distinct series names and nonnegative values.',
          '请检查分类名、两个不同的系列名和非负数值。',
        )
      : tr(
          'In PowerPoint, right-click the chart and choose Edit Data.',
          '用 PowerPoint 打开，右键点击图表，选择「编辑数据」。',
        )
  $('star').textContent = downloaded
    ? tr('Useful? Star SlidePeel ↗', '有帮助？给项目点个 Star ↗')
    : tr('View source ↗', '查看源码 ↗')
}
plot.onpointerdown = (e) => {
  const i = e.target.dataset.index
  if (!ready || i === undefined || drag || e.button !== 0) return
  e.preventDefault()
  active = Number(i)
  if (paired() && kind === 'line') {
    const sibling = active ^ 1
    const point = new DOMPoint(e.clientX, e.clientY).matrixTransform(plot.getScreenCTM().inverse())
    const distance = (k) => Math.abs(point.y - y(rows[k].value))
    if (distance(sibling) < distance(active)) active = sibling
  }
  drag = { id: e.pointerId, start: e.clientY, value: rows[active].value }
  plot.setPointerCapture(e.pointerId)
  $('cells').children[active].scrollIntoView({
    block: 'nearest',
    inline: 'nearest',
  })
  draw()
}
plot.onpointermove = (e) => {
  if (!drag || e.pointerId !== drag.id) return
  const d = drag.start - e.clientY
  const value = Math.min(
    limit,
    ceiling,
    Math.max(0, drag.value + (d * ceiling * 238) / plot.getBoundingClientRect().height / 170),
  )
  rows[active].value = Number(value.toFixed(Number($('precision').value)))
  $('cells').children[active].lastChild.value = rows[active].value
  downloaded = false
  draw()
}
plot.onlostpointercapture = () => {
  drag = null
  draw()
}
$('try').onclick = () => {
  if (sample === 'pairs' && paired()) {
    active = 2
    rows[2].value = rows[2].value === 7 ? 4 : 7
  } else if (sample === 'single') {
    active = 5
    rows[5].value = rows[5].value === 45 ? 80 : 45
  } else rows.forEach((r) => (r.value = Math.round(r.value)))
  downloaded = false
  refresh()
  if (sample && active != null)
    $('cells').children[active].scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    })
}
$('restore').onclick = () => {
  if (previousScale) return cancelScale()
  rows.forEach((r, i) => (r.value = original[i]))
  downloaded = false
  err()
  refresh()
}
$('apply').onclick = recompute
$('marks').onclick = () => {
  show = !show
  refresh()
}
for (const id of scaleFields)
  $(id).oninput = () => {
    if (id === 'ref') {
      tick = 0
      $('ref').querySelector('option[value="-1"]')?.remove()
      $('known').value = ''
      active = undefined
      show = true
    }
    invalidate()
  }
$('title').oninput = () => {
  downloaded = false
  draw()
}
function setTick(distance) {
  const b = detected.bars[0],
    max = detected.horizontal ? source.width - b.x : b.y + b.height
  if (distance < 1 || distance > max) {
    err(
      tr(
        'Select a point above zero or to the right of the baseline.',
        '请选择基线上方或右侧的刻度。',
      ),
    )
    return
  }
  if (!tick) {
    $('ref').append(new Option(tr('Axis tick', '刻度线'), '-1'))
    $('ref').value = '-1'
    $('known').value = ''
  }
  active = undefined
  show = true
  tick = distance
  err()
  invalidate()
}
$('less').onclick = () => setTick(tick - 1)
$('more').onclick = () => setTick(tick + 1)
scan.onclick = (e) => {
  const box = scan.getBoundingClientRect()
  const x = ((e.clientX - box.left) / box.width) * scan.width,
    y = ((e.clientY - box.top) / box.height) * scan.height
  const i = detected.bars.findIndex(
    (b) => x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height,
  )
  if (i === -1 || e.shiftKey) {
    const b = detected.bars[0]
    const point = snapTick(
      source.getContext('2d').getImageData(0, 0, source.width, source.height),
      detected.horizontal,
      Math.round(detected.horizontal ? x : y),
    )
    setTick(detected.horizontal ? point - b.x : b.y + b.height - point)
  } else if (i !== Number($('ref').value)) {
    $('ref').value = i
    $('ref').oninput()
  }
  $('known').focus()
  $('known').select()
}
for (const [i, c] of theme.entries()) {
  const btn = document.createElement('button')
  btn.style.backgroundColor = '#' + c
  btn.dataset.color = c
  btn.setAttribute('aria-label', ['Violet', 'Teal', 'Orange', 'Blue'][i])
  btn.onclick = () => {
    color = c
    downloaded = false
    draw()
  }
  $('swatches').append(btn)
}
for (const k of ['bar', 'line'])
  $(k).onclick = () => {
    kind = k
    downloaded = false
    draw()
  }
$('open').onclick = () => $('file').click()
$('file').onchange = () => {
  const f = $('file').files[0]
  if (f) fromFile(f)
  $('file').value = ''
}
document.addEventListener('paste', (e) => {
  const file = e.clipboardData.files[0]
  if (file) {
    e.preventDefault()
    fromFile(file)
  }
})
document.ondragover = (e) => {
  if (e.dataTransfer.types.includes('Files')) {
    e.preventDefault()
    document.body.classList.add('dragging')
  }
}
document.ondragleave = (e) => {
  if (!e.relatedTarget) document.body.classList.remove('dragging')
}
document.ondrop = (e) => {
  e.preventDefault()
  document.body.classList.remove('dragging')
  if (e.dataTransfer.files.length) fromFile(e.dataTransfer.files[0])
}
$('save').onclick = () => source.toBlob((b) => save(b, 'source.png'))
$('demo').onclick = newDemo
$('pairsDemo').onclick = pairedDemo
$('pair').onchange = () => {
  active = undefined
  downloaded = false
  err()
  refresh()
}
for (const id of ['first', 'second'])
  $(id).oninput = () => {
    downloaded = false
    draw()
  }
$('locale').onclick = () => {
  zh = !zh
  lang()
  if (sample && ['Workshop registrations', '工作坊报名人数'].includes($('title').value))
    $('title').value = tr('Workshop registrations', '工作坊报名人数')
  if (sample === 'pairs' && ['Sales and costs', '销售额与成本'].includes($('title').value))
    $('title').value = tr('Sales and costs', '销售额与成本')
  refresh()
}
for (const format of ['svg', 'csv', 'xlsx', 'pptx'])
  $(format).onclick = async () => {
    if (!valid()) return
    try {
      const params = {
        title: $('title').value,
        rows: rows.map((r, i) => ({ value: r.value, label: category(i) })),
        kind,
        color,
        series: paired() ? seriesNames() : null,
      }
      let bytes
      if (format === 'svg') bytes = vector(params, ceiling, source.width / source.height)
      else if (format === 'csv') bytes = csv(params.rows, params.series)
      else {
        bytes = await exportChart(params)
        if (format === 'xlsx') bytes = workbook(bytes)
      }
      const types = {
        svg: 'image/svg+xml;charset=utf-8',
        csv: 'text/csv;charset=utf-8',
        xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      }
      save(new Blob([bytes], { type: types[format] }), 'chart.' + format)
      downloaded = true
      draw()
    } catch {
      err(tr('Export failed. Check the data and try again.', '导出失败，请检查数据后重试。'))
    }
  }
lang()
if (new URLSearchParams(location.search).get('demo') === 'pairs') pairedDemo()
else newDemo()
