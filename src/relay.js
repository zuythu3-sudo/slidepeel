import demo from '../examples/relay.pptx?url&inline'
import june from '../examples/june.xlsx?url&inline'
import { openDeck, display } from './relay-engine.js'
const $ = (id) => document.getElementById(id)
const lang = new URLSearchParams(location.search).get('lang') || navigator.language
const zh = lang.startsWith('zh')
const t = (en, cn) => (zh ? cn : en)
document.documentElement.lang = t('en', 'zh-CN')
for (const e of document.querySelectorAll('[data-en]'))
  e.textContent = t(e.dataset.en, e.dataset.zh)
$('lang').textContent = t('中文', 'EN')
$('lang').onclick = () => (location.search = '?lang=' + t('zh', 'en'))
$('before').href = demo
$('after').href = june
const bytes = (url) => Uint8Array.from(atob(url.split(',')[1]), (c) => c.charCodeAt(0))
const fmt = (n) => n.toLocaleString('en-US', { maximumFractionDigits: 8 })
const make = (tag, cls, str = '') => {
  const e = document.createElement(tag)
  e.className = cls
  e.textContent = str
  return e
}
const page = (n) => t('Slide ' + n, '第 ' + n + ' 页')
let deck,
  point,
  options,
  matches,
  name,
  sample,
  updates,
  animation,
  playing = false
function stop() {
  cancelAnimationFrame(animation)
  playing = false
}
function select(i) {
  stop()
  point = options[i].point
  $('point').value = String(i)
  matches = deck.matches(point).map((m) => ({ ...m, on: sample && m.recommended }))
  $('old').textContent = fmt(point.old)
  $('cell').textContent = point.tab + '  /  ' + point.ref
  $('dial').min = Math.min(0, point.old * 2, -Math.abs(point.old) * 0.1)
  $('dial').max = Math.max(1, point.old * 2, Math.abs(point.old))
  $('dial').step = 'any'
  $('amount').value = options[i].next ?? point.old
  $('error').textContent = ''
  build()
  render()
}
function choose(list) {
  options = list
  $('point').replaceChildren(
    ...options.map(
      ({ point: p, next }, i) =>
        new Option(
          page(p.group.page) +
            '  ·  ' +
            (p.name || p.tab) +
            ' / ' +
            p.label +
            (next != null ? '  →  ' + fmt(next) : ''),
          i,
        ),
    ),
  )
  $('source').textContent =
    name +
    '  /  ' +
    t(deck.pages + ' slides', deck.pages + ' 页') +
    (list[0].next != null
      ? t(
          '  /  ' + list.length + (list.length === 1 ? ' difference' : ' differences'),
          '  /  ' + list.length + ' 处差异',
        )
      : '')
  select(list[0].next != null ? 0 : list.length - 1)
}
function load(data, filename, isSample = false) {
  const next = openDeck(data)
  deck = next
  name = filename
  sample = isSample
  choose(deck.points.map((point) => ({ point })))
  $('try').textContent = sample
    ? t('Try June.xlsx   →', '试用新数据  June.xlsx  →')
    : t('Reload example', '重新打开示例')
  $('panel').hidden = false
}
function compare(data, animate = false) {
  const changes = deck.compare(data)
  if (!changes.length) throw Error('nomatch')
  choose(changes)
  if (animate) {
    playing = true
    const next = changes[0].next,
      start = point.old
    const begin = performance.now()
    function tick(now) {
      const f = Math.min(1, Math.max(0, (now - begin) / 800))
      $('amount').value = Math.round(start + (next - start) * (1 - (1 - f) ** 3))
      playing = f < 1
      render()
      if (f < 1) animation = requestAnimationFrame(tick)
    }
    tick(begin)
  }
}
function fail(err) {
  $('error').textContent =
    {
      size: t('File too large. Try a smaller report.', '文件过大，请用较小的月报。'),
      nochart: t(
        'No supported chart found. Try a PowerPoint chart with embedded Excel data.',
        '没找到支持的图表。请尝试含内嵌 Excel 的原生图表。',
      ),
      nomatch: t(
        'No changed literal values with the same sheet, address, row label and series.',
        '没有找到表名、位置、行标签和系列名均相同且数值发生变化的单元格。',
      ),
    }[err.message] ||
    t('Unable to process this file. Check the format.', '无法处理此文件，请检查文件格式。')
  $('error').scrollIntoView({ block: 'nearest' })
}
function toggle(m) {
  const label = make('label', 'switch')
  const box = make('input', '')
  box.type = 'checkbox'
  box.checked = m.on
  box.onchange = () => {
    m.on = box.checked
    build()
    render()
  }
  label.append(box, t('Sync', '同步'))
  return label
}
function build() {
  updates = []
  $('pages').replaceChildren()
  $('others').replaceChildren()
  const rows = [...matches, { page: point.group.page, chart: true, on: true }].sort(
    (a, b) => a.page - b.page,
  )
  for (const m of rows) {
    const kind = m.chart ? t('Chart', '图表') : m.table ? t('Table', '表格') : t('Text', '文字')
    const title = page(m.page) + '   /   ' + kind
    if (!m.on) {
      const row = make('div', 'row')
      const context = m.table
        ? [m.table.data[m.table.i][0], m.table.data[0][m.table.j]].join(' · ')
        : m.caption
      const field = make('span', 'caption', m.line === m.raw ? context : m.line)
      field.title = field.textContent
      row.append(
        make('strong', '', title),
        field,
        make('b', '', m.raw),
        make(
          'span',
          'hold',
          m.recommended ? t('Likely match', '建议核对') : t('Unchanged', '保留原值'),
        ),
        toggle(m),
      )
      $('others').append(row)
      continue
    }
    const card = make('article', '')
    const head = make('div', 'head')
    head.append(
      make('strong', '', title),
      m.chart ? make('span', 'linked', t('●  Linked Excel', '●  内嵌 Excel')) : toggle(m),
    )
    const body = make('div', 'face')
    card.append(head, body)
    $('pages').append(card)
    if (m.chart) {
      const series = point.group.series
      const i = series.indexOf(point),
        from = Math.min(Math.max(0, i - 3), Math.max(0, series.length - 6))
      const windowed = series.slice(from, from + 6)
      const max = Math.max(1, ...windowed.map((p) => Math.abs(p.old)), Math.abs(point.old) * 1.46)
      body.classList.add('chart')
      const heading = make('h2', '', point.name || point.tab)
      if (point.old >= 0) {
        heading.append(make('span', 'hint', t('↕ Drag dark bar', '↕ 拖动深色柱')))
      }
      body.append(heading)
      const bars = make('div', 'bars')
      for (const p of windowed) {
        const col = make('div', p === point ? 'col focus' : 'col')
        const bar = make('div', 'bar')
        if (p === point && point.old >= 0) {
          bar.classList.add('drag')
          let startY, startValue, scale
          bar.onpointerdown = (e) => {
            e.preventDefault()
            stop()
            bar.setPointerCapture(e.pointerId)
            startValue = Math.max(0, $('amount').valueAsNumber || 0)
            startY = e.clientY
            scale = Math.max(max, startValue) / (0.76 * col.clientHeight)
          }
          bar.onpointermove = (e) => {
            if (!bar.hasPointerCapture(e.pointerId)) return
            setAmount(Math.max(0, startValue + (startY - e.clientY) * scale))
          }
        }
        const number = make('strong', '')
        bar.append(number)
        col.append(bar, make('small', '', p.label))
        bars.append(col)
        updates.push((num) => {
          const value = p === point ? num : p.old
          number.textContent = fmt(value)
          bar.style.height = (Math.abs(value) / Math.max(max, Math.abs(num))) * 76 + '%'
          bar.classList.toggle('negative', value < 0)
        })
      }
      body.append(bars)
    } else if (m.table) {
      const { data, i, j } = m.table
      const table = make('table', '')
      const subset = (len, k, n) =>
        [
          ...new Set([
            0,
            k,
            ...Array.from({ length: n }, (_, a) => Math.max(0, k - n + 1) + a).filter(
              (a) => a < len,
            ),
          ]),
        ].sort((a, b) => a - b)
      for (const r of subset(data.length, i, 4)) {
        const tr = table.insertRow()
        if (r === i) tr.className = 'active'
        for (const c of subset(data[r].length, j, 4)) {
          const td = tr.insertCell()
          td.textContent = data[r][c]
          if (r === i && c === j) {
            td.className = 'hit'
            updates.push((num) => (td.textContent = display(m, num)))
          }
        }
      }
      body.append(table)
    } else {
      body.classList.add('kpi')
      const big = make('b', '')
      body.append(
        make('h2', '', m.line === m.raw ? point.label + ' / ' + point.name : m.line),
        big,
        make('span', '', m.caption),
      )
      updates.push((num) => {
        big.textContent = display(m, num)
        big.style.fontSize = Math.min(18, 105 / big.textContent.length) + 'cqw'
      })
    }
  }
}
function render() {
  $('follow').hidden = true
  const num = $('amount').valueAsNumber
  const valid =
    Number.isFinite(num) && Math.abs(num) < 1e15 && /^-?\d+(\.\d{1,8})?$/.test(String(num))
  const next = valid ? num : point.old
  const changed = point.old !== next
  const selected = matches.filter((m) => m.on)
  const count = new Set([point.group.page, ...selected.map((m) => m.page)]).size
  $('dial').value = next
  for (const fn of updates) fn(next)
  $('count').textContent = t(count + ' linked slide' + (count === 1 ? '' : 's'), count + ' 页联动')
  $('status').textContent = !valid
    ? t('Enter a plain number with up to 8 decimals.', '请填写有效数字，最多 8 位小数。')
    : changed
      ? t(
          'Updating ' + count + (count === 1 ? ' slide' : ' slides') + ' and the embedded workbook',
          '即将更新 ' + count + ' 页和内嵌 Excel',
        ) +
        '     ·     ' +
        fmt(point.old) +
        '  →  ' +
        fmt(next)
      : t('Change a number to create a copy.', '修改数字后即可另存副本。')
  $('panel').classList.toggle('changed', changed)
  $('save').disabled = !changed || playing
}
$('point').onchange = (e) => select(+e.target.value)
$('reset').onclick = () => choose(deck.points.map((point) => ({ point })))
$('try').onclick = () => {
  try {
    if (sample) compare(bytes(june), !matchMedia('(prefers-reduced-motion: reduce)').matches)
    else load(bytes(demo), 'relay.pptx', true)
  } catch (e) {
    fail(e)
  }
}
$('amount').oninput = () => {
  stop()
  render()
}
function setAmount(value) {
  stop()
  $('amount').value = Number.isInteger(point.old) ? Math.round(value) : +value.toFixed(5)
  render()
}
$('dial').oninput = (e) => setAmount(+e.target.value)
$('open').onclick = () => $('file').click()
$('compare').onclick = () => $('book').click()
async function read(f, isBook) {
  try {
    if (!f) return
    if (f.size > 32 * 1024 ** 2) throw Error('size')
    const data = new Uint8Array(await f.arrayBuffer())
    if (isBook) compare(data)
    else load(data, f.name)
  } catch (e) {
    fail(e)
  }
}
for (const key of ['file', 'book'])
  $(key).onchange = (e) => {
    read(e.target.files[0], key === 'book')
    e.target.value = ''
  }
window.ondragover = (e) => e.preventDefault()
window.ondrop = (e) => {
  e.preventDefault()
  const f = e.dataTransfer.files[0]
  if (f) read(f, /\.xlsx$/i.test(f.name))
}
function download(out, file, type) {
  const a = make('a', '')
  a.href = URL.createObjectURL(
    new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.' + type }),
  )
  a.download = name.replace(/\.pptx$/i, '') + file
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 30000)
}
$('extract').onclick = () =>
  download(deck.originalBook(point), '-original.xlsx', 'spreadsheetml.sheet')
$('save').onclick = () => {
  stop()
  try {
    const out = deck.exportDeck(
      point,
      $('amount').valueAsNumber,
      matches.filter((m) => m.on),
    )
    download(out, '-updated.pptx', 'presentationml.presentation')
    $('follow').hidden = false
    $('status').textContent = t(
      '✓ Reopened the copy. Chart and Excel values agree.',
      '✓ 已回读副本，图表和内嵌 Excel 数值一致。',
    )
  } catch (e) {
    fail(e)
  }
}
load(bytes(demo), 'relay.pptx', true)
