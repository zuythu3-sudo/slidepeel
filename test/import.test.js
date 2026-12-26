import test from 'node:test'
import assert from 'node:assert/strict'
import { strToU8, zipSync } from 'fflate'
import { extractSlides, inspectSlides, selectSlideParts } from '../src/import.js'

const MB = 1024 * 1024
const metadata = (text) => zipSync({ 'ppt/presentation.xml': strToU8(text) })

test('selects up to ten parts in the requested order using one-based slide numbers', () => {
  const parts = Array.from({ length: 200 }, (_, i) => 'slides/slide' + (200 - i) + '.xml')
  assert.deepEqual(selectSlideParts(parts, [200, 1, 11]), [
    'slides/slide1.xml',
    'slides/slide200.xml',
    'slides/slide190.xml',
  ])
  assert.deepEqual(selectSlideParts(parts, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), parts.slice(0, 10))
})

test('declines empty, oversized, invalid, duplicate and out-of-range slide selections', () => {
  const parts = Array.from({ length: 12 }, (_, i) => 'slide' + (i + 1))
  for (const pages of [undefined, null, '1', [], [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]]) {
    assert.throws(() => selectSlideParts(parts, pages), /1–10 slides/)
  }
  for (const pages of [[0], [-1], [13], [1.5], ['1'], [NaN], [1, 12, 1], new Array(1)]) {
    assert.throws(() => selectSlideParts(parts, pages), /Invalid or duplicate/)
  }
})

test('rejects unsupported input and malformed or unrelated archives before XML parsing', () => {
  assert.throws(() => extractSlides(new Uint8Array(30 * MB + 1)), /30 MB/)
  assert.throws(() => extractSlides(strToU8('not a zip archive')))
  assert.throws(() => extractSlides(zipSync({ 'unrelated.txt': new Uint8Array(0) })), /metadata/)
})

test('counts even skipped entries against the total decompression budget', () => {
  const chunk = new Uint8Array(MB)
  const parts = Array.from({ length: 66 }, (_, i) => ['unused/' + i, chunk])
  const archive = zipSync(Object.fromEntries(parts), { level: 1 })
  assert.ok(archive.length < MB)
  assert.throws(() => inspectSlides(archive), /65 MB/)
  assert.throws(() => extractSlides(archive), /65 MB/)
})

test('rejects path traversal and ambiguous case-insensitive duplicate package entries', () => {
  const empty = new Uint8Array()
  for (const name of ['../unsafe', 'ppt/../slide.xml', '/ppt/file.xml', 'D:\\file.xml']) {
    assert.throws(() => extractSlides(zipSync({ [name]: empty })), /Unsafe/)
  }
  const dup = zipSync({ 'ppt/presentation.xml': empty, 'ppt/Presentation.xml': empty })
  assert.throws(() => extractSlides(dup), /duplicate/)
})

test('limits XML size and declines document types before handing anything to DOMParser', () => {
  assert.throws(() => extractSlides(metadata('x'.repeat(MB + 1))), /oversized/)
  assert.throws(() => extractSlides(metadata('<!DOCTYPE presentation><presentation/>')), /declarations/)
  if (typeof DOMParser === 'undefined') {
    assert.throws(() => extractSlides(metadata('<presentation/>')), /browser XML parser/)
  }
})
