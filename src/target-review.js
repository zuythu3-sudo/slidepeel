const target = /^(target|goal|目标|目标值|目标数)$/i
const actual = /^(actual|actuals|实际|实际值|实际数)$/i
const isTarget = (p) => target.test(p.name.trim())

// A shared category cell identifies the same reporting period. Never pair by
// a repeated month name or the same amount elsewhere in the presentation.
export function chartPairs(points) {
  const groups = new Map()
  for (const p of points) {
    if (p.group.seriesCount !== 2) continue
    const key = JSON.stringify([p.group.part, p.tab, p.row])
    if (!groups.has(key)) groups.set(key, [])
    groups.get(key).push(p)
  }
  const pairs = new Map()
  for (const group of groups.values()) {
    if (group.length !== 2 || isTarget(group[0]) === isTarget(group[1])) continue
    const [value, goal] = isTarget(group[0]) ? [group[1], group[0]] : group
    if (!value.name.trim() || value.label !== goal.label) continue
    const pair = { value, goal }
    for (const p of group) pairs.set(p, pair)
  }
  return pairs
}

function amount(text) {
  const m = /^([$€£¥￥]?)\s*(-?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,8})?)$/.exec(text.trim())
  if (!m) return
  const n = Number(m[2].replaceAll(',', ''))
  if (Math.abs(n) < 1e15) return { n, unit: m[1] }
}

function column(headers, pattern) {
  const indexes = headers.flatMap((s, i) => (pattern.test(s.trim()) ? [i] : []))
  return indexes.length === 1 ? indexes[0] : -1
}

export function targetChanges(pairs, rows) {
  const edits = new Map(rows.map((r) => [r.point, r.next]))
  const linked = new Set()
  const tables = new Map()
  const changes = []
  function check(page, title, a, b, x, y) {
    if ([a, b, x, y].some((v) => !Number.isFinite(v) || Number(v.toFixed(8)) !== v)) return
    if (Math.sign(a - b) === Math.sign(x - y)) return
    changes.push({ page, title, before: a - b, after: x - y })
  }
  for (const row of rows) {
    const pair = pairs.get(row.point)
    if (pair) linked.add(pair)
    for (const { table, on, page, old } of row.matches ?? []) {
      if (!on || !table || !table.i) continue
      const { data, i, j } = table
      const cells = data[i]
      const parsed = amount(cells[j])
      if (!parsed || parsed.n !== old) continue
      if (!tables.has(cells)) tables.set(cells, { page, headers: data[0], updates: new Map() })
      tables.get(cells).updates.set(j, row.next)
    }
  }
  for (const { value: p, goal: g } of linked) {
    check(
      p.group.page,
      p.name + ' / ' + p.label,
      p.old,
      g.old,
      edits.get(p) ?? p.old,
      edits.get(g) ?? g.old,
    )
  }
  for (const [cells, { page, headers, updates }] of tables) {
    const a = column(headers, actual)
    const b = column(headers, target)
    if (a < 0 || b < 0 || !cells[a] || !cells[b] || (!updates.has(a) && !updates.has(b))) continue
    const x = amount(cells[a])
    const y = amount(cells[b])
    if (!x || !y || x.unit !== y.unit) continue
    const label = cells.find((v, i) => i !== a && i !== b && /[a-zA-Z\u4e00-\u9fff]/.test(v))
    check(page, label || headers[a], x.n, y.n, updates.get(a) ?? x.n, updates.get(b) ?? y.n)
  }
  return changes
}
