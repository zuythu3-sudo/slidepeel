import { test } from 'node:test'
import assert from 'node:assert/strict'
import { maskGraphics, combine } from '../src/graphics.js'

test('mask removes a large drawing from a second OCR input and retains a small word', () => {
  const data = new Uint8ClampedArray(200 * 100 * 4).fill(255)
  for (let y = 0; y < 100; y++) data.fill(0, y * 800, y * 800 + 200)
  data.fill(0, 800 * 32 + 320, 800 * 32 + 372)
  assert.equal(maskGraphics({ width: 200, height: 100, data }), true)
  assert.equal(data[0], 255)
  assert.equal(data[800 * 32 + 320], 0)
})
test('discard a giant spurious glyph and keep the more confident text across passes', () => {
  const word = { x: 10, y: 30, w: 60, h: 15, text: 'News', confidence: 94 }
  const other = { ...word, y: 2, text: 'Today' }
  const pass = [
    { ...word, x: 12, confidence: 62, text: 'Ne ws' },
    { x: 100, y: 0, w: 80, h: 95, text: '@', confidence: 36 },
  ]
  assert.deepEqual(combine(pass, [word, other], 100), [other, word])
})
