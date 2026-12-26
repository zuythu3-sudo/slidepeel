import test from 'node:test'
import assert from 'node:assert/strict'
import { strFromU8, unzipSync } from 'fflate'
import { buildDeck, typography } from '../src/deck.js'

// A transparent pixel is enough to exercise packaging. Source geometry is
// supplied separately, exactly as it is by the editor.
const background =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAAbitOmMAAAAASUVORK5CYII='
const box = {
  x: 160,
  y: 90,
  w: 320,
  h: 40,
  text: 'Q1 & Q2 <report>',
  fontSize: 40,
  bold: true,
  color: '#3295AA',
}
const page = { width: 1600, height: 900, background, boxes: [box] }

async function unpack(pages) {
  const blob = await buildDeck(pages)
  assert.equal(blob.type, 'application/vnd.openxmlformats-officedocument.presentationml.presentation')
  return unzipSync(new Uint8Array(await blob.arrayBuffer()))
}

test('writes an embedded picture behind editable, single-line text boxes', async () => {
  const chinese = { ...box, text: '营收 2026', y: 180, bold: false }
  const files = await unpack([{ ...page, boxes: [box, chinese] }])
  const xml = strFromU8(files['ppt/slides/slide1.xml'])
  assert.match(xml, /<p:pic>.*<\/p:pic><p:sp>/s)
  assert.equal(
    Buffer.from(files['ppt/media/image-1-1.png']).toString('base64'),
    background.split(',')[1],
  )
  const shapes = xml.match(/<p:sp>.*?<\/p:sp>/gs)
  assert.equal(shapes.length, 2)
  for (const shape of shapes) {
    assert.match(shape, /<p:cNvSpPr txBox="1"/)
    assert.match(shape, /<a:bodyPr wrap="none" lIns="0" tIns="0" rIns="0" bIns="0"[^>]*anchor="ctr"/)
  }
  assert.match(shapes[0], /<a:t>Q1 &amp; Q2 &lt;report&gt;<\/a:t>/)
  assert.match(shapes[0], /<a:latin typeface="Arial"/)
  assert.match(shapes[0], /<a:rPr [^>]*sz="2400" b="1"/)
  assert.match(shapes[0], /<a:srgbClr val="3295AA"/)
  assert.match(shapes[0], /<a:off x="1219200" y="685800"\/><a:ext cx="2438400" cy="304800"/)
  assert.match(shapes[1], /<a:t>营收 2026<\/a:t>/)
  assert.match(shapes[1], /<a:ea typeface="Microsoft YaHei"/)
  assert.doesNotMatch(shapes[1], / b="1"/)
})

test('centers each photo and its text using the same scale in the first image’s layout', async () => {
  const files = await unpack([
    page,
    { ...page, width: 1200, height: 1800 },
    { ...page, width: 1600, height: 500, boxes: [] },
  ])
  assert.match(strFromU8(files['ppt/presentation.xml']), /<p:sldSz cx="12192000" cy="6858000"/)
  const portrait = strFromU8(files['ppt/slides/slide2.xml'])
  // A 1200 × 1800 image fits at 3810 EMU/px, with 3810000 EMU on both sides.
  assert.match(portrait, /<p:pic>.*<a:off x="3810000" y="0"\/>\s*<a:ext cx="4572000" cy="6858000"/s)
  assert.match(portrait, /<p:sp>.*<a:off x="4419600" y="342900"\/><a:ext cx="1219200" cy="152400"/s)
  assert.match(portrait, /<a:rPr [^>]*sz="1200"/)
  const banner = strFromU8(files['ppt/slides/slide3.xml'])
  assert.match(banner, /<a:off x="0" y="1524000"\/>\s*<a:ext cx="12192000" cy="3810000"/)
  assert.doesNotMatch(banner, /<p:sp>/)
})

test('typography preserves manual settings and estimates dimensions without the DOM', () => {
  assert.deepEqual(typography(box), { fontFamily: 'Arial', fontSize: 40, bold: true })
  const line = { text: '中文测试', h: 40, w: 160 }
  const style = typography(line)
  assert.equal(style.fontFamily, 'Microsoft YaHei')
  assert.ok(style.fontSize > 0 && style.fontSize <= 40)
  assert.ok(typography({ ...line, w: 80 }).fontSize < style.fontSize)
})

test('honors portrait orientation when the first page is a phone capture', async () => {
  const files = await unpack([{ ...page, width: 900, height: 1600 }])
  assert.match(strFromU8(files['ppt/presentation.xml']), /<p:sldSz cx="6858000" cy="12192000"/)
  assert.match(strFromU8(files['ppt/slides/slide1.xml']), /<a:ext cx="6858000" cy="12192000"/)
})

test('removes XML control characters and keeps pasted breaks in one line', async () => {
  const files = await unpack([{ ...page, boxes: [{ ...box, text: 'a\u0000b\r\nc' }] }])
  assert.match(strFromU8(files['ppt/slides/slide1.xml']), /<a:t>ab c<\/a:t>/)
})

test('rejects missing pages, invalid image dimensions and nonlocal backgrounds', async () => {
  await assert.rejects(buildDeck([]), /Add a slide/)
  await assert.rejects(buildDeck([{ ...page, height: 0 }]), /dimensions/)
  await assert.rejects(
    buildDeck([{ ...page, background: 'https://example.org/image.png' }]),
    /local PNG/,
  )
})
