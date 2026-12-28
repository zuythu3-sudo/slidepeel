import { test } from 'node:test'
import assert from 'node:assert/strict'
import { detectBars, estimate, csv, snapTick } from '../src/chart-scan.js'
import { exportChart, workbook } from '../src/chart-deck.js'
import { unzipSync, strFromU8 } from 'fflate'

function image() {
  const width = 500,
    height = 300
  const data = new Uint8ClampedArray(width * height * 4).fill(255)
  return {
    width,
    height,
    data,
    fill(x, y, w, h, shade = 80) {
      for (let j = y; j < y + h; j++) {
        for (let i = x; i < x + w; i++) data.set([shade, shade, shade, 255], 4 * (j * width + i))
      }
    },
  }
}

test('bar measurement ignores detached legend swatches and snaps to nearby rules', () => {
  const img = image()
  img.fill(30, 45, 440, 1, 200)
  img.fill(415, 70, 20, 8)
  img.fill(415, 85, 20, 8)
  ;[100, 170, 30, 65].forEach((v, i) => img.fill(55 + 90 * i, 245 - v, 55, v, 32 + i * 40))
  const { bars, horizontal } = detectBars(img)
  assert.equal(horizontal, false)
  assert.deepEqual(
    bars.map((b) => b.length),
    [100, 170, 30, 65],
  )
  const mark = snapTick(img, false, 48)
  assert.equal(mark, 45)
  assert.deepEqual(estimate(bars, -1, 100, 1, 0, 245 - mark), [50, 85, 15, 32.5])
  assert.deepEqual(estimate(bars, 0, 100, 0, 50), [100, 135, 65, 83])
  assert.throws(() => estimate(bars, 0, 2, 1, 5))
})
test('horizontal bars, an empty crop, and stacks', () => {
  const img = image()
  assert.equal(detectBars(img), null)
  ;[100, 200, 300].forEach((v, i) => img.fill(30, 15 + 80 * i, v, 40, 130))
  const hit = detectBars(img)
  assert.equal(hit.horizontal, true)
  assert.deepEqual(estimate(hit.bars, 2, 12), [4, 8, 12])
  ;[100, 200, 300].forEach((v, i) => img.fill(30 + v, 15 + 80 * i, 50, 40, 55))
  assert.equal(detectBars(img), null)
})
test('spreadsheet-safe category labels and native editable data, without original image', async () => {
  const rows = [
    { label: '=1+1', value: 10 },
    { label: '五月 & "sales"', value: 15.6 },
  ]
  assert.ok(csv(rows).includes('"\'=1+1"'))
  const bytes = await exportChart({ rows, title: 'A & B', kind: 'bar', color: '5045D5' })
  const z = unzipSync(bytes)
  assert.ok(!Object.keys(z).some((k) => k.startsWith('ppt/media/') && !k.endsWith('/')))
  const chart = strFromU8(z[Object.keys(z).find((k) => /^ppt\/charts\/chart\d+\.xml$/.test(k))])
  assert.match(chart, /<c:externalData/)
  assert.match(chart, /<c:v>15.6<\/c:v>/)
  const xls = unzipSync(workbook(bytes))
  const sheet = strFromU8(xls['xl/worksheets/sheet1.xml'])
  assert.match(sheet, /<c r="B3"><v>15.6<\/v>/)
  assert.doesNotMatch(sheet, /<f>/)
  assert.ok(strFromU8(xls['xl/sharedStrings.xml']).includes('五月 &amp;'))
})
