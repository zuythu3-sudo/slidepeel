import test from 'node:test'
import assert from 'node:assert/strict'
import { chartPairs, targetChanges } from '../src/target-review.js'

test('only compare two named series in one chart and reporting period', () => {
  const a = {
    group: { page: 3, part: 'a', seriesCount: 2 },
    name: '成本',
    label: '五月',
    tab: 'A',
    row: 'A5',
    old: 14,
  }
  const b = { ...a, name: '目标', old: 18 }
  const edits = [
    { point: a, next: 21 },
    { point: b, next: 20 },
  ]
  assert.deepEqual(targetChanges(chartPairs([a, b]), edits), [
    { page: 3, title: '成本 / 五月', before: -4, after: 1 },
  ])
  for (const other of [
    { tab: 'B' },
    { row: 'A6' },
    { group: { ...b.group, part: 'b' } },
    { name: 'Forecast' },
    { group: { ...b.group, seriesCount: 3 } },
  ]) {
    assert.equal(chartPairs([a, { ...b, ...other }]).size, 0)
  }
})

test('table checks follow selected values, including both edits on the same row', () => {
  const data = [
    ['KPI', 'Actual', 'Target', 'Target %'],
    ['Sales', '$2,149,000', '$2,160,000', '-1%'],
  ]
  const row = (j, old, next) => ({
    point: {},
    next,
    matches: [{ page: 5, table: { i: 1, j, data }, old, on: true }],
  })
  const actual = row(1, 2149000, 2189000)
  const check = (...rows) => targetChanges(new Map(), rows)
  assert.deepEqual(check(actual), [{ page: 5, title: 'Sales', before: -11000, after: 29000 }])
  assert.deepEqual(check(actual, row(2, 2160000, 2200000)), [])
  actual.matches[0].on = false
  assert.deepEqual(check(actual), [])
  actual.matches[0].on = true
  for (const text of ['€2,160,000', '2.16M', 'N/A', '$2,160,000*']) {
    data[1][2] = text
    assert.deepEqual(check(actual), [])
  }
})
