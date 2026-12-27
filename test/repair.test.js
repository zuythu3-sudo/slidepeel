import test from 'node:test'
import assert from 'node:assert/strict'
import { analyze, repair } from '../src/repair.js'

globalThis.ImageData ??= class ImageData {
  constructor(data, width, height) {
    Object.assign(this, { data, width, height })
  }
}

const white = [255, 255, 255, 255]
const navy = [15, 31, 52, 255]
const box = { x: 10, y: 8, w: 25, h: 13 }

function fill(image, { x, y, w, h }, color) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) {
      image.data.set(typeof color === 'function' ? color(i, j) : color, 4 * (j * image.width + i))
    }
  }
  return image
}

function make(bg, width = 48, height = 36) {
  const image = new ImageData(new Uint8ClampedArray(width * height * 4), width, height)
  return fill(image, { x: 0, y: 0, w: width, h: height }, bg)
}

function glyphs(image, color) {
  for (const x of [10, 20, 32]) fill(image, { ...box, x, w: 3 }, color)
  fill(image, { ...box, y: 13, h: 2 }, color)
  return image
}

test('dark glyphs on white, preserving the input and disconnected or colorful neighbors', () => {
  const expected = make(white)
  fill(expected, { x: 36, y: 8, w: 1, h: 13 }, navy)
  fill(expected, { x: 14, y: 9, w: 2, h: 3 }, [230, 110, 5, 255])
  const input = glyphs(structuredClone(expected), navy)
  const before = input.data.slice()
  assert.deepEqual(analyze(input, box), { color: '#0f1f34', background: '#ffffff', complex: false })
  const output = repair(input, [box])
  assert.ok(output instanceof ImageData)
  assert.deepEqual(output.data, expected.data)
  assert.deepEqual(input.data, before)
})

test('removes white ink and connected two-pixel antialiasing on a dark slide', () => {
  const input = glyphs(make(navy), white)
  fill(input, { x: 8, y: 8, w: 2, h: 13 }, (x) => (x === 8 ? [30, 45, 65, 255] : [135, 143, 154, 255]))
  assert.deepEqual(analyze(input, box), { color: '#ffffff', background: '#0f1f34', complex: false })
  assert.deepEqual(repair(input, [box]).data, make(navy).data)
})

test('estimates the full two-dimensional gradient even with a neighboring rule crossing a sample row', () => {
  const bg = (x, y) => [100 + x + y, 160 - x + y, 200 - 2 * y, 255]
  const expected = make(bg)
  fill(expected, { x: 0, y: 5, w: 48, h: 1 }, navy)
  const input = glyphs(structuredClone(expected), [7, 13, 17, 255])
  assert.equal(analyze(input, box).background, '#8898ac')
  assert.deepEqual(repair(input, [box]).data, expected.data)
})

test('fractional, clipped and invalid boxes never wrap onto other rows', () => {
  const bg = (x, y) => [x, 2 * y, 50 + y, 255]
  const input = make(bg)
  fill(input, { x: 0, y: 0, w: 9, h: 8 }, white)
  const clipped = { x: -2.2, y: -0.9, w: 10.4, h: 8.1 }
  const outside = { x: 100, y: 5, w: 4, h: 8 }
  assert.equal(analyze(input, clipped).color, '#ffffff')
  assert.deepEqual(
    repair(input, [clipped, outside, { ...box, w: 0 }, { ...box, x: NaN }]).data,
    make(bg).data,
  )
  assert.equal(analyze(input, outside).complex, true)
})

test('nearby selected lines do not pollute each other’s sampling rings', () => {
  const input = make(white)
  const second = { x: 10, y: 23, w: 25, h: 8 }
  fill(input, box, navy)
  fill(input, second, [70, 10, 140, 255])
  for (const boxes of [
    [box, second],
    [second, box],
  ]) {
    assert.deepEqual(repair(input, boxes).data, make(white).data)
  }
})

test('textured backgrounds are flagged, and no surrounding samples means no invented fill', () => {
  const input = glyphs(
    make((x, y) => ((x + y) % 2 ? white : navy)),
    [180, 0, 0, 255],
  )
  assert.equal(analyze(input, box).complex, true)
  const whole = { x: 0, y: 0, w: input.width, h: input.height }
  assert.equal(analyze(input, whole).complex, true)
  for (const boxes of [[whole], []]) {
    const output = repair(input, boxes)
    assert.notEqual(output.data, input.data)
    assert.deepEqual(output.data, input.data)
  }
})

test('transparent backgrounds recover alpha as well as color', () => {
  const bg = [0, 0, 0, 0]
  assert.deepEqual(repair(glyphs(make(bg), white), [box]).data, make(bg).data)
})

test('JPEG color residue is only smoothed next to ink inside the marked area', () => {
  const paper = [255, 244, 222, 255]
  const speck = [240, 242, 244, 255]
  const input = glyphs(make(paper), navy)
  const dot = (x, y, color) => fill(input, { x, y, w: 1, h: 1 }, color)
  const color = (im, x, y) => [...im.data.slice(4 * (y * im.width + x), 4 * (y * im.width + x + 1))]
  dot(13, 8, speck)
  dot(16, 8, speck)
  dot(9, 8, speck)
  dot(14, 8, [240, 90, 40, 255])
  const fixed = repair(input, [box], { jpeg: true })
  assert.deepEqual(color(fixed, 13, 8), paper)
  assert.deepEqual(color(repair(input, [box]), 13, 8), speck)
  assert.deepEqual(color(fixed, 16, 8), speck)
  assert.deepEqual(color(fixed, 9, 8), speck)
  assert.deepEqual(color(fixed, 14, 8), [240, 90, 40, 255])
})
