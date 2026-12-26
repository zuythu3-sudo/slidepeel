import assert from 'node:assert/strict'
import test from 'node:test'
import { extractLines, recognize } from '../src/ocr.js'

function word(text, x0, y0, x1, y1, confidence = 90) {
  return { text, bbox: { x0, y0, x1, y1 }, confidence }
}

function block(...lines) {
  return { paragraphs: [{ lines }] }
}

test('splits distant columns, preserves normal spaces and scores each run separately', () => {
  const line = {
    ...word('Daily users $500', 10, 12, 310, 42),
    words: [
      word('Daily', 10, 13, 78, 42, 98),
      word('users', 87, 18, 145, 38, 86),
      word('$500', 240, 12, 310, 41, 45),
    ],
  }
  assert.deepEqual(extractLines([block(line)]), [
    { text: 'Daily users', x: 10, y: 13, w: 135, h: 29, confidence: 92 },
    { text: '$500', x: 240, y: 12, w: 70, h: 29, confidence: 45 },
  ])
})

test('keeps the tighter Chinese line box and removes spurious spaces', () => {
  const line = {
    ...word('2026 业务 增长 ， 团队 协作 。\n\n', 61, 161, 312, 189, 96),
    words: [
      word('2026', 61, 161, 121, 189),
      word('业务 增长 ，', 126, 157, 220, 202),
      word('团队 协作 。', 219, 157, 315, 202),
    ],
  }
  assert.deepEqual(extractLines([block(line)]), [
    { text: '2026 业务增长，团队协作。', x: 61, y: 161, w: 251, h: 28, confidence: 96 },
  ])
})

test('maps scaled lines back to source pixels without clipping edges', () => {
  const blocks = [block(word('A', 3, 6, 13, 20, 102)), block(word('B', 20, 6, 28, 19, -1))]
  assert.deepEqual(extractLines(blocks, 0.5, 0.75), [
    { text: 'A', x: 1, y: 4, w: 6, h: 11, confidence: 100 },
    { text: 'B', x: 10, y: 4, w: 4, h: 11, confidence: 0 },
  ])
})

test('returns no boxes for blank images or unusable lines', () => {
  assert.deepEqual(extractLines(null), [])
  assert.deepEqual(extractLines([block(word('  ', 0, 0, 30, 16), word('x', 2, 0, 2, 10))]), [])
})

test('ignore uncertain bracket fragments without dropping prices, labels or deliberate symbols', () => {
  const blocks = [
    block(
      word('[|', 3, 3, 28, 28, 18),
      word('[Q3]', 33, 3, 93, 28, 55),
      word('¥29', 100, 3, 160, 28, 43),
      word('||', 165, 3, 175, 28, 94),
      word('+', 180, 3, 192, 28, 44),
    ),
  ]
  assert.deepEqual(
    extractLines(blocks).map((b) => b.text),
    ['[Q3]', '¥29', '||', '+'],
  )
})

test('rejects unavailable models and zero-area canvases before starting a worker', async () => {
  await assert.rejects(recognize({ width: 1, height: 1 }, 'fra'), /language/)
  await assert.rejects(recognize({ width: 1, height: 0 }), /empty image/)
})
