import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import PptxGenJS from 'pptxgenjs'

const poster =
  'data:image/png;base64,' + (await readFile('examples/future-forms.png')).toString('base64')

function wideDeck() {
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  return deck
}

function replaceXml(parts, path, before, after) {
  const xml = strFromU8(parts[path])
  expect(xml, path).toContain(before)
  parts[path] = strToU8(xml.replace(before, after))
}

async function openDeck(page, deck, patch) {
  let buffer = await deck.write({ outputType: 'nodebuffer' })
  if (patch) {
    const parts = unzipSync(buffer)
    patch(parts)
    buffer = Buffer.from(zipSync(parts, { level: 0 }))
  }
  await page.goto('/?mode=single&lang=en')
  await page.locator('#file').setInputFiles({
    name: 'workshop.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer,
  })
}

test('a slide background with speaker notes yields one editable date after OCR', async ({
  page,
}) => {
  const deck = wideDeck()
  const slide = deck.addSlide()
  slide.background = { data: poster }
  slide.addNotes('Speaker notes are not visible on the poster.')
  await openDeck(page, deck)
  await expect(page.locator('#pageName')).toHaveText('workshop.pptx · 1', { timeout: 60_000 })
  await expect(page.locator('#count')).toHaveText(/^0 \/ [1-9]\d*$/)
  await page
    .locator('#targets')
    .getByRole('button', { name: /May 14,? 2027/i })
    .click()
  await page.locator('#value').fill('April 19')
  const pending = page.waitForEvent('download')
  await page.locator('#export').click()
  const output = unzipSync(await readFile(await (await pending).path()))
  expect(output['ppt/slides/slide2.xml']).toBeUndefined()
  const xml = strFromU8(output['ppt/slides/slide1.xml'])
  expect(xml).toContain('<p:pic>')
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(xml).toContain('<a:t>April 19</a:t>')
})

test('the picker skips altered or linked backgrounds without losing a clean page', async ({
  page,
  context,
  baseURL,
}) => {
  const requests = []
  await context.route(/^https?:\/\//, (route) => {
    const url = new URL(route.request().url())
    if (url.origin === baseURL) return route.continue()
    requests.push(url.href)
    return route.abort()
  })
  const deck = wideDeck()
  for (let i = 1; i <= 9; i++) {
    const slide = deck.addSlide()
    slide.background = { data: poster }
    if (i === 1) slide.addText('Do not discard this caption')
    if (i === 2) slide.addImage({ data: poster, x: 0, y: 0, w: '100%', h: '100%' })
  }
  await openDeck(page, deck, (parts) => {
    const edit = (n, from, to) => replaceXml(parts, 'ppt/slides/slide' + n + '.xml', from, to)
    edit(3, '<a:srcRect/>', '<a:srcRect l="2000"/>')
    edit(4, '<a:fillRect/>', '<a:fillRect b="3000"/>')
    edit(5, '<a:effectLst/>', '<a:effectLst><a:blur rad="10000"/></a:effectLst>')
    edit(6, '<a:lum/>', '<a:lum bright="5000"/>')
    edit(7, '<a:blip r:embed=', '<a:blip r:link="rId1" r:embed=')
    replaceXml(
      parts,
      'ppt/slides/_rels/slide8.xml.rels',
      'Target="../media/Slide-8-image-1.png"',
      'TargetMode="External" Target="https://example.invalid/poster.png"',
    )
  })
  const button = (n) => page.locator('#thumbnails button[value="' + n + '"]')
  // Previews finish in order. Until then every button starts out disabled.
  await expect(button(9)).toBeEnabled()
  for (let i = 1; i <= 8; i++) {
    await expect(button(i)).toBeDisabled()
    await expect(button(i).locator('canvas')).toHaveCount(0)
  }
  await button(9).click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pptx · 9')
  expect(requests).toEqual([])
})

test('full-slide pictures allow Office size rounding but no inset or visible scaling', async ({
  page,
}) => {
  const deck = wideDeck()
  // Re-saving in PowerPoint can leave the picture 404 EMU shorter than its slide.
  const emuPerInch = 914400
  for (const { x = 0, y = 0, dw = 0, dh = 0 } of [
    { dh: -404 },
    { dw: 404 },
    { x: 1 },
    { y: 1 },
    { dh: -58000 },
    { dw: 58000 },
    {},
  ]) {
    deck.addSlide().addImage({
      data: poster,
      x: x / emuPerInch,
      y: y / emuPerInch,
      w: (12192000 + dw) / emuPerInch,
      h: (6858000 + dh) / emuPerInch,
    })
  }
  await openDeck(page, deck)
  const button = (n) => page.locator('#thumbnails button[value="' + n + '"]')
  await expect(button(7)).toBeEnabled()
  for (const i of [1, 2]) await expect(button(i)).toBeEnabled()
  for (const i of [3, 4, 5, 6]) await expect(button(i)).toBeDisabled()
  await button(1).click()
  await button(2).click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#filmstrip button')).toHaveCount(2)
})
