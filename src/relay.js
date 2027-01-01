import monthly from '../examples/monthly.pptx?url&inline'
import updatesFile from '../examples/revisions.xlsx?url&inline'
import storesDeck from '../examples/stores.pptx?url&inline'
import storesFile from '../examples/stores.xlsx?url&inline'
import { openDeck, display } from './relay-engine.js'
import { chartPairs, targetChanges } from './target-review.js'
const $ = (id) => document.getElementById(id)
const params = new URLSearchParams(location.search)
const stores = params.get('demo') === 'stores'
const targets = params.get('demo') === 'targets'
const demo = stores ? storesDeck : monthly
const revisions = stores ? storesFile : updatesFile
const demoName = stores ? 'stores.pptx' : 'monthly.pptx'
const lang = params.get('lang') || navigator.language
const zh = lang.startsWith('zh')
const t = (en, cn) => (zh ? cn : en)
document.documentElement.lang = t('en', 'zh-CN')
for (const e of document.querySelectorAll('[data-en]'))
  e.textContent = t(e.dataset.en, e.dataset.zh)
$('lang').textContent = t('中文', 'EN')
$('lang').onclick = () =>
  (location.search =
    (stores ? '?demo=stores&' : targets ? '?demo=targets&' : '?') + 'lang=' + t('zh', 'en'))
$('before').href = demo
$('after').href = revisions
if (stores) {
  $('before').download = demoName
  $('after').download = 'stores.xlsx'
}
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
  pairs,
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
let current
const pending = new Map()
const chosen = () => Array.from(pending.values()).filter((row) => row.include)
function initMatches(row) {
  row.matches ??= deck.matches(row.point).map((m) => ({ ...m, on: sample && m.recommended }))
  return row.matches
}
function select(i) {
  stop()
  current = options[i]
  point = current.point
  $('point').value = String(i)
  matches = initMatches(current)
  $('old').textContent = fmt(point.old)
  $('cell').textContent = point.tab + '  /  ' + point.ref
  $('dial').min = Math.min(0, point.old * 2, -Math.abs(point.old) * 0.1)
  $('dial').max = Math.max(1, point.old * 2, Math.abs(point.old))
  $('dial').step = 'any'
  $('amount').value = current.next
  $('error').textContent = ''
  build()
  render()
}
function choose() {
  pending.clear()
  options = deck.points.map((p, i) => ({ point: p, i, next: p.old, include: true }))
  $('point').replaceChildren(
    ...options.map(
      ({ point: p, i }) =>
        new Option(
          page(p.group.page) + ' · ' + (p.name || p.tab) + ' / ' + p.label + ' · ' + p.ref,
          i,
        ),
    ),
  )
  $('source').textContent = name + ' / ' + t(deck.pages + ' slides', deck.pages + ' 页')
  select(
    sample && stores
      ? 0
      : sample
        ? deck.points.findIndex((p) => p.name === 'Orders' && p.label === 'Jun')
        : options.length - 1,
  )
}
function edit(row, next) {
  row.next = next
  row.include = true
  if (next === row.point.old) pending.delete(row.point)
  else pending.set(row.point, row)
}
function batchUI(rows, conflict) {
  $('batch').hidden = !pending.size
  $('tally').textContent = t(
    rows.length + ' of ' + pending.size + ' changes selected',
    '已选 ' + rows.length + ' / ' + pending.size + ' 项',
  )
  const all = rows.length === pending.size
  $('include').textContent = all ? t('Clear selection', '全不选') : t('Select all', '全选')
  $('include').onclick = () => {
    stop()
    for (const row of pending.values()) row.include = !all
    select(current.i)
  }
  const buttons = []
  for (const row of pending.values()) {
    const p = row.point
    const el = make(
      'div',
      'change' +
        (row === current ? ' active' : '') +
        (row.include ? '' : ' muted') +
        (conflict.has(row) ? ' clash' : ''),
    )
    const box = make('input', '')
    box.type = 'checkbox'
    box.checked = row.include
    const label = page(p.group.page) + ' · ' + (p.name || p.tab) + ' / ' + p.label + ' · ' + p.ref
    box.setAttribute('aria-label', label)
    box.onchange = () => {
      stop()
      row.include = box.checked
      select(current.i)
    }
    const btn = make('button', '')
    btn.append(make('small', '', label), make('strong', '', fmt(p.old) + ' → ' + fmt(row.next)))
    btn.onclick = () => select(row.i)
    el.append(box, btn)
    buttons.push(el)
  }
  $('changes').replaceChildren(...buttons)
}
function load(data, filename, isSample = false) {
  const next = openDeck(data)
  deck = next
  pairs = chartPairs(deck.points)
  name = filename
  sample = isSample
  if (targets) {
    const h = document.querySelector('.hero h1')
    const p = document.querySelector('.hero p')
    h.textContent = sample
      ? t('Did June beat its target?', '六月订单达标了吗？')
      : h.dataset[t('en', 'zh')]
    p.textContent = sample
      ? t(
          'Try toggling the June target. Check the gap before you rewrite the summary.',
          '勾选或取消六月目标的改动，看看差额怎么变，再核对月报结论。',
        )
      : p.dataset[t('en', 'zh')]
  }
  if (stores) {
    const h = document.querySelector('.hero h1'),
      p = document.querySelector('.hero p')
    h.textContent = sample
      ? t('Same total. Same leader?', '总额没变，第一名还是它吗？')
      : h.dataset[t('en', 'zh')]
    p.textContent = sample
      ? t(
          'Compare the revised sales file. Check which store leads before sharing the report.',
          '三家店，两份报表。对比修订后的 Excel，看看哪家店的销售额最高。',
        )
      : p.dataset[t('en', 'zh')]
  }
  choose()
  $('try').textContent = sample
    ? stores
      ? t('Compare revisions   →', '对比修订表 →')
      : t('Try 3 changes   →', '试试同时改 3 项  →')
    : t('Reload example', '重新打开示例')
  $('panel').hidden = false
  if (targets && sample) compare(bytes(revisions))
}
function compare(data, animate = false) {
  const changes = deck.compare(data)
  if (!changes.length) throw Error('nomatch')
  if (
    pending.size &&
    !animate &&
    !confirm(
      t(
        'Replace the current edits with this workbook comparison?',
        '用这次 Excel 对比结果替换当前改动？',
      ),
    )
  )
    return
  const previous = point
  choose()
  const byPoint = new Map(options.map((r) => [r.point, r]))
  const primary = changes.find((c) => c.point === previous) ?? changes[0]
  for (const { point: p, next } of changes) {
    const row = byPoint.get(p)
    edit(row, next)
    if (sample) initMatches(row)
  }
  select(byPoint.get(primary.point).i)
  if (animate) {
    playing = true
    const next = primary.next,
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
      conflict: t(
        'Two changes target the same text. Uncheck one match.',
        '两项改动指向同一个位置，请取消一处同步。',
      ),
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
      const max = Math.max(
        1,
        ...windowed.map((p) =>
          Math.abs(p !== point && pending.get(p)?.include ? pending.get(p).next : p.old),
        ),
        Math.abs(point.old) * 1.46,
      )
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
          const value = p === point ? num : pending.get(p)?.include ? pending.get(p).next : p.old
          bar.classList.toggle('edited', value !== p.old)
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
          const other = chosen().find(
            (row) =>
              row !== current &&
              row.matches?.some(
                (h) => h.on && h.table?.data === data && h.table.i === r && h.table.j === c,
              ),
          )
          if (other) {
            td.className = 'revised'
            const link = other.matches.find(
              (h) => h.on && h.table?.data === data && h.table.i === r && h.table.j === c,
            )
            td.textContent = display(link, other.next)
          }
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
function validNumber(num) {
  return Number.isFinite(num) && Math.abs(num) < 1e15 && /^-?\d+(\.\d{1,8})?$/.test(String(num))
}
function reviewStores() {
  $('review').hidden = !(stores && sample)
  if ($('review').hidden) return
  const values = options.map((row) => (row.include ? row.next : row.point.old))
  const total = values.reduce((sum, n) => sum + n, 0)
  const highest = Math.max(...values)
  const previous = Math.max(...options.map((row) => row.point.old))
  const sameLeaders = options.every(
    (row, i) => (row.point.old === previous) === (values[i] === highest),
  )
  const names = options.filter((_, i) => values[i] === highest).map((row) => row.point.label)
  $('sales').textContent = '$' + fmt(total)
  $('leader').textContent = names.join(' / ')
  const missing = chosen().filter((row) => !row.matches?.some((m) => m.table && m.on)).length
  $('verdict').textContent = missing
    ? t('Review the table. Unsynced rows: ' + missing, '请复核表格，还有 ' + missing + ' 行未同步')
    : !pending.size
      ? t('Original report', '原始月报')
      : total !== options.reduce((sum, row) => sum + row.point.old, 0)
        ? t('Total changed. Check edits.', '总额已变化，请核对改动')
        : sameLeaders
          ? t('Total unchanged', '总额未变')
          : t('Same total, new leader', '总额没变，排名已变')
}
function reviewTargets(rows) {
  const box = $('crossings')
  const changes = targetChanges(pairs, rows)
  box.hidden = !changes.length
  box.replaceChildren()
  if (!changes.length) return
  const gap = (n) => {
    if (n === 0) return t('On target', '持平')
    const value = fmt(Math.abs(n))
    return n < 0
      ? t(value + ' below', '低于目标 ' + value)
      : t(value + ' above', '高于目标 ' + value)
  }
  const title = make('strong', '', t('Target check', '目标复核'))
  const list = make('div', 'gapList')
  for (const c of changes) {
    const item = make('div', 'gapItem')
    item.append(
      make('span', '', page(c.page) + ' · ' + c.title),
      make('b', '', gap(c.before) + ' → ' + gap(c.after)),
    )
    list.append(item)
  }
  const pages = new Set()
  for (const row of rows) {
    for (const m of row.matches ?? []) {
      if (m.on && !m.table && m.line !== m.raw) pages.add(m.page)
    }
  }
  const refs = Array.from(pages)
    .sort((a, b) => a - b)
    .map(page)
    .join(t(', ', '、'))
  const note = t(
    'Review the wording' +
      (refs ? ' on ' + refs : '') +
      '. Percentages and summaries are not recalculated.',
    '请复核' + (refs ? refs + '的' : '') + '结论和百分比。摘要与差额需手动更新。',
  )
  box.append(title, list, make('span', 'gapNote', note))
}
function render() {
  $('follow').hidden = true
  if (targets && sample)
    $('try').textContent = pending.size
      ? t('Reset example', '还原示例')
      : t('Try 3 changes   →', '试试同时改 3 项  →')
  const num = $('amount').valueAsNumber
  const valid = validNumber(num) || (!pending.has(point) && num === point.old)
  if (valid && !playing && current.next !== num) edit(current, num)
  const rows = chosen()
  const owners = new Map(),
    conflict = new Set(),
    pages = new Set()
  for (const row of rows) {
    pages.add(row.point.group.page)
    for (const m of (row.matches ?? []).filter((h) => h.on)) {
      pages.add(m.page)
      if (owners.has(m.target)) {
        conflict.add(row)
        conflict.add(owners.get(m.target))
      }
      owners.set(m.target, row)
    }
  }
  const invalid = rows.filter((row) => !validNumber(row.next))
  for (const row of invalid) conflict.add(row)
  const next = valid && current.include ? num : point.old
  $('dial').value = valid ? num : point.old
  for (const fn of updates) fn(next)
  batchUI(rows, conflict)
  reviewStores()
  reviewTargets(valid && !playing && !conflict.size ? rows : [])
  const count = rows.length
    ? pages.size
    : new Set([point.group.page, ...matches.filter((m) => m.on).map((m) => m.page)]).size
  $('count').textContent = t(count + ' linked slide' + (count === 1 ? '' : 's'), count + ' 页联动')
  $('status').textContent =
    !valid || invalid.length
      ? t('Enter a plain number with up to 8 decimals.', '请填写有效数字，最多 8 位小数。')
      : conflict.size
        ? t(
            'One location, two changes. Review the red items and uncheck one match.',
            '同一位置被分给了多个指标，请检查红色项并取消重复同步。',
          )
        : rows.length
          ? t(
              'Exporting ' +
                rows.length +
                ' chart values · ' +
                owners.size +
                ' text or table updates',
              '本次导出 ' + rows.length + ' 个图表数值 · ' + owners.size + ' 处文字或表格同步',
            )
          : t('Change a number or select an edit to save a copy.', '改数或勾选改动后即可另存副本。')
  $('panel').classList.toggle('changed', point.old !== next)
  $('save').disabled = !valid || !rows.length || playing || conflict.size > 0
}
$('point').onchange = (e) => select(+e.target.value)
$('reset').onclick = () => choose()
$('try').onclick = () => {
  try {
    if (targets && sample && pending.size) return choose()
    if (sample)
      compare(bytes(revisions), !stores && !matchMedia('(prefers-reduced-motion: reduce)').matches)
    else load(bytes(demo), demoName, true)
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
      chosen().map((row) => ({
        point: row.point,
        next: row.next,
        selected: (row.matches ?? []).filter((m) => m.on),
      })),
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
load(bytes(demo), demoName, true)
