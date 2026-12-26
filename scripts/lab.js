// Build the classroom exercise from the same poster and one-slide PPTX
// available in the README. No uploaded files or runtime libraries are needed.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { unzipSync } from 'fflate'

const read = (name) => readFile(new URL(name, import.meta.url))
const deck = await read('../examples/date-only.pptx')
const unpacked = unzipSync(deck)

// This exercise only edits a fixed-width date in our own stored ZIP entry.
// Locate both CRC fields during the build, never parse user archives here.
function entry(name) {
  const central = deck.lastIndexOf(name) - 46
  assert(central >= 0 && deck.readUInt32LE(central) === 0x02014b50)
  const local = deck.readUInt32LE(central + 42)
  assert.equal(deck.readUInt32LE(local), 0x04034b50)
  assert.equal(deck.readUInt16LE(local + 8), 0, 'Expected a stored entry')
  assert.equal(deck.readUInt16LE(local + 6) & 8, 0, 'Unexpected data descriptor')
  const start = local + 30 + deck.readUInt16LE(local + 26) + deck.readUInt16LE(local + 28)
  const end = start + deck.readUInt32LE(local + 22)
  assert(deck.subarray(start, end).equals(unpacked[name]))
  return { start, end, checksums: [local + 14, central + 16] }
}

const slide = entry('ppt/slides/slide1.xml')
const image = entry('ppt/media/image-1-1.png')
const date = deck.indexOf('June 9, 2027', slide.start)
assert(date >= slide.start && date + 12 <= slide.end)
const template = (await read('lab.html')).toString()
const original = await read('../examples/future-forms.png')
const lab = template
  .replace('/*LAYOUT*/ null', () => JSON.stringify({ slide, image, date }))
  .replace('PPTX_BASE64', () => deck.toString('base64'))
  .replace('SOURCE_BASE64', () => original.toString('base64'))
assert(Buffer.byteLength(lab) < 2_000_000)
await writeFile(new URL('../dist/date-lab.html', import.meta.url), lab)
