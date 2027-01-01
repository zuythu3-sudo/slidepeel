import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate'

function requireOk(ok, code = 'invalid') {
  if (!ok) throw new Error(code)
}
const all = (x, n) => Array.from(x?.getElementsByTagNameNS('*', n) ?? [])
const one = (x, n) => x?.getElementsByTagNameNS('*', n)[0]
const val = (x, n) => one(x, n)?.textContent ?? ''
const id = (x) =>
  Array.from(x?.attributes ?? []).find((a) => a.localName === 'id' && a.namespaceURI)?.value
const save = (doc) => strToU8(new XMLSerializer().serializeToString(doc))
const numeric = (s) => /^-?\d+(?:\.\d+)?$/.test(s) && Number.isFinite(+s) && Math.abs(+s) < 1e15

// Share an expansion budget across the outer presentation and its nested books.
function pkg(bytes, budget = { size: 0, count: 0 }) {
  requireOk(bytes?.length <= 32 * 1024 ** 2, 'size')
  const seen = new Set()
  const files = unzipSync(bytes, {
    filter: (f) => {
      requireOk(
        (budget.size += f.originalSize) <= 128 * 1024 ** 2 && ++budget.count <= 5000,
        'size',
      )
      requireOk(
        !seen.has(f.name) && !/(^|\/)(?:\.{1,2}|__proto__)\/|^\/|\\|^__proto__$/.test(f.name),
      )
      requireOk(!/vbaProject\.bin|_xmlsignatures\//i.test(f.name), 'unsupported')
      seen.add(f.name)
      return true
    },
  })
  const parsed = new Map()
  function read(path) {
    if (!parsed.has(path)) {
      const raw = files[path]
      requireOk(raw && raw.length < 12 * 1024 ** 2)
      const xml = strFromU8(raw)
      requireOk(!/<!DOCTYPE|<!ENTITY/i.test(xml))
      const doc = new DOMParser().parseFromString(xml, 'application/xml')
      requireOk(!one(doc, 'parsererror'))
      parsed.set(path, doc)
    }
    return parsed.get(path)
  }
  function target(from, rid) {
    const key = from.replace(/([^/]+)$/, '_rels/$1.rels')
    if (!rid || !files[key]) return
    const rel = all(read(key), 'Relationship').find((r) => r.getAttribute('Id') === rid)
    if (!rel || rel.getAttribute('TargetMode') === 'External') return
    const url = new URL(rel.getAttribute('Target'), 'https://local/' + from)
    if (url.origin === 'https://local') return decodeURIComponent(url.pathname.slice(1))
  }
  return { files, read, target }
}

function workbook(bytes, budget) {
  const pack = pkg(bytes, budget)
  const root = 'xl/workbook.xml'
  const shared = pack.files['xl/sharedStrings.xml']
    ? all(pack.read('xl/sharedStrings.xml'), 'si').map((s) =>
        all(s, 't')
          .map((t) => t.textContent)
          .join(''),
      )
    : []
  const sheets = new Map()
  function sheet(name) {
    if (!sheets.has(name)) {
      const spec = all(pack.read(root), 'sheet').find((s) => s.getAttribute('name') === name)
      const path = pack.target(root, id(spec))
      if (!path) return
      const doc = pack.read(path)
      const cells = new Map(all(doc, 'c').map((c) => [c.getAttribute('r'), c]))
      function get(ref) {
        const c = cells.get(ref),
          t = c?.getAttribute('t'),
          v = val(c, 'v')
        if (!c || one(c, 'f')) return
        if (t === 's') return shared[v]
        if (t === 'inlineStr') return val(c, 'is')
        if (t === 'str' || !t || t === 'n') return v
      }
      function literal(ref) {
        const c = cells.get(ref)
        return c && ['n', null].includes(c.getAttribute('t')) && numeric(get(ref))
          ? one(c, 'v')
          : null
      }
      sheets.set(name, { path, doc, get, literal })
    }
    return sheets.get(name)
  }
  return { ...pack, sheet }
}

function refs(node) {
  const m = /^(?:'((?:[^']|'')+)'|([^'![\]]+))!\$?([A-Z]+)\$?(\d+)(?::\$?\3\$?(\d+))?$/.exec(
    val(node, 'f'),
  )
  if (!m) return
  const [, quoted, plain, col, start, end = start] = m
  if (+end < +start || end - start > 5000) return
  return {
    sheet: quoted?.replaceAll("''", "'") || plain,
    at: (i) => (Number.isInteger(i) && i >= 0 && i <= end - start ? col + (+start + i) : null),
  }
}
function seriesData(ser, book) {
  const tx = one(ser, 'tx'),
    cat = one(ser, 'cat'),
    values = one(ser, 'val')
  const r = refs(values),
    x = refs(cat),
    h = refs(tx)
  if (!r || !x || x.sheet !== r.sheet || (h && h.sheet !== r.sheet)) return []
  const sheet = book.sheet(r.sheet)
  if (!sheet) return []
  const name = val(tx, 'v')
  if (h && sheet.get(h.at(0)) !== name) return []
  const labels = new Map(all(cat, 'pt').map((p) => [p.getAttribute('idx'), val(p, 'v')]))
  const points = []
  for (const p of all(values, 'pt')) {
    const idx = p.getAttribute('idx'),
      ref = r.at(+idx),
      label = labels.get(idx)
    const cache = one(p, 'v'),
      cell = sheet.literal(ref),
      row = x.at(+idx)
    if (
      !ref ||
      !label ||
      !cell ||
      !numeric(cache?.textContent) ||
      +cache.textContent !== +cell.textContent ||
      sheet.get(row) !== label
    )
      continue
    points.push({
      ref,
      label,
      name,
      cache,
      cell,
      old: +cell.textContent,
      sheet,
      tab: r.sheet,
      row,
      header: h?.at(0),
    })
  }
  return points
}
const clean = (s) => s.toLowerCase().trim().replace(/\s+/g, ' ')
const content = (node) =>
  all(node, 't')
    .map((t) => t.textContent)
    .join('')
function slideText(doc, page, path) {
  const shapes = all(doc, 'sp').map(content).filter(Boolean)
  const context = clean(shapes.join(' '))
  const hits = []
  function scan(item, table) {
    for (const para of all(item, 'p')) {
      if (one(para, 'fld') || one(para, 'br')) continue
      const runs = all(para, 't')
      const line = content(para)
      for (const m of line.matchAll(
        /(?<![\dA-Za-z.,%+\-−(])(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?![\dA-Za-z%％)]|[.,]\d)/g,
      )) {
        const raw = m[0]
        if (/^0\d/.test(raw)) continue
        hits.push({
          page,
          path,
          doc,
          table,
          context,
          runs,
          line,
          raw,
          index: m.index,
          old: +raw.replaceAll(',', ''),
          caption:
            shapes
              .filter((s) => !s.includes(raw) && s !== s.toUpperCase())
              .slice(-2)
              .join(' · ') || shapes[0],
        })
      }
    }
  }
  for (const item of all(doc, 'sp')) scan(item)
  for (const tbl of all(doc, 'tbl')) {
    const rows = all(tbl, 'tr').map((r) => all(r, 'tc'))
    const data = rows.map((row) => row.map(content))
    rows.forEach((row, i) => row.forEach((cell, j) => scan(cell, { data, i, j })))
  }
  return hits
}
function format(raw, num) {
  const digits = raw.split('.')[1]?.length || 0
  return num.toLocaleString('en-US', {
    useGrouping: raw.includes(','),
    minimumFractionDigits: digits,
    maximumFractionDigits: Math.max(digits, 8),
  })
}
export function display(hit, num) {
  return format(hit.raw, num)
}
function replaceHit(hit, num) {
  let offset = 0
  hit.runs.forEach((t) => {
    const orig = t.textContent
    const start = hit.index - offset,
      end = start + hit.raw.length
    if (start < orig.length && end > 0)
      t.textContent =
        orig.slice(0, Math.max(start, 0)) + (start >= 0 ? display(hit, num) : '') + orig.slice(end)
    offset += orig.length
  })
}
export function openDeck(bytes) {
  const budget = { size: 0, count: 0 }
  const pack = pkg(bytes, budget)
  const root = 'ppt/presentation.xml'
  // Section metadata also has sldId elements, but those are not slide relationships.
  const presentation = pack.read(root).documentElement
  const children = (node, name) =>
    Array.from(node.children).filter(
      (el) => el.namespaceURI === presentation.namespaceURI && el.localName === name,
    )
  const [list] = children(presentation, 'sldIdLst')
  requireOk(list)
  const slides = children(list, 'sldId').map((s) => pack.target(root, id(s)))
  const hits = [],
    groups = [],
    books = new Map(),
    seen = new Set(),
    reused = new Set()
  let total = 0
  slides.forEach((path, i) => {
    const doc = pack.read(path),
      page = i + 1
    hits.push(...slideText(doc, page, path))
    for (const node of all(doc, 'chart')) {
      total++
      const part = pack.target(path, id(node))
      if (!part) continue
      const chart = pack.read(part),
        key = pack.target(part, id(one(chart, 'externalData')))
      if (!key?.endsWith('.xlsx') || !pack.files[key]) continue
      if (seen.has(key)) {
        reused.add(key)
        continue
      }
      seen.add(key)
      const book = workbook(pack.files[key], budget)
      books.set(key, book)
      const refsSeen = new Set()
      const chartSeries = all(chart, 'ser')
      for (const ser of chartSeries) {
        const series = seriesData(ser, book)
        if (!series.length) continue
        const g = { series, page, key, chart, part, seriesCount: chartSeries.length }
        groups.push(g)
        for (const p of series) {
          const address = p.tab + '!' + p.ref
          if (refsSeen.has(address)) reused.add(key)
          refsSeen.add(address)
          p.group = g
        }
      }
    }
  })
  const points = groups.filter((g) => !reused.has(g.key)).flatMap((g) => g.series)
  requireOk(points.length, 'nochart')
  function matches(p) {
    return hits
      .filter((h) => h.old === p.old)
      .map((h) => {
        const t = h.table
        const name = clean(p.name),
          label = clean(p.label)
        const recommended = Boolean(
          name &&
          label &&
          (t
            ? clean(t.data[0][t.j] || '') === name && clean(t.data[t.i][0] || '') === label
            : name.length >= 3 &&
              label.length >= 3 &&
              h.context.includes(name) &&
              h.context.includes(label) &&
              h.line.trim() === h.raw),
        )
        return { ...h, target: h, recommended }
      })
  }
  function compare(data) {
    const book = workbook(data)
    return points.flatMap((p) => {
      const s = book.sheet(p.tab),
        v = s?.literal(p.ref)
      if (
        !v ||
        !p.header ||
        !p.name ||
        s.get(p.header) !== p.name ||
        s.get(p.row) !== p.label ||
        +v.textContent === p.old
      )
        return []
      return [{ point: p, next: +v.textContent }]
    })
  }
  // Validate all assignments before touching the DOM. A text occurrence may
  // belong to only one change even when several metrics share a prior value.
  function exportDeck(changes) {
    const assigned = new Set(),
      pointsSeen = new Set(),
      original = new Map()
    const patches = new Map(),
      workbooks = new Map(),
      replacements = []
    requireOk(changes.length)
    for (const { point: p, next, selected } of changes) {
      requireOk(points.includes(p) && !pointsSeen.has(p) && numeric(String(next)) && next !== p.old)
      pointsSeen.add(p)
      const { part, chart, key } = p.group
      patches.set(part, chart)
      if (!workbooks.has(key)) workbooks.set(key, new Map())
      workbooks.get(key).set(p.sheet.path, p.sheet.doc)
      for (const n of [p.cell, p.cache]) original.set(n, n.textContent)
      for (const { target } of selected) {
        requireOk(
          hits.includes(target) && target.old === p.old && !assigned.has(target),
          'conflict',
        )
        assigned.add(target)
        patches.set(target.path, target.doc)
        replacements.push({ target, next })
        for (const n of target.runs) original.set(n, n.textContent)
      }
    }
    try {
      for (const { point: p, next } of changes)
        p.cell.textContent = p.cache.textContent = String(next)
      // Right-to-left keeps the offsets valid when two numbers share a run.
      replacements.sort((a, b) => b.target.index - a.target.index)
      for (const { target, next } of replacements) replaceHit(target, next)
      const files = { ...pack.files }
      for (const [key, sheets] of workbooks) {
        const inner = { ...books.get(key).files }
        for (const [path, doc] of sheets) inner[path] = save(doc)
        files[key] = zipSync(inner)
      }
      for (const [path, doc] of patches) files[path] = save(doc)
      const out = zipSync(files)
      const check = openDeck(out)
      const ids = (p) => JSON.stringify([p.group.part, p.tab, p.ref])
      const actual = new Map(check.points.map((p) => [ids(p), p.old]))
      for (const { point: p, next } of changes) requireOk(actual.get(ids(p)) === next, 'verify')
      return out
    } finally {
      for (const [n, v] of original) n.textContent = v
    }
  }
  function originalBook(p) {
    return pack.files[p.group.key]
  }
  return { points, matches, compare, exportDeck, originalBook, total, pages: slides.length }
}
