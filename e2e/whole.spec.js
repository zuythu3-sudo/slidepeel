import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import PptxGenJS from 'pptxgenjs'

const replacement = 'July 18'
const privateNote = 'Instructor notes must stay in the source deck'

async function makeDeck(page, count, overlay = 0) {
  // Give each page unique bytes, including the ones on either side of the edit.
  const images = await page.evaluate((count) => {
    const canvas = document.createElement('canvas')
    canvas.width = 480
    canvas.height = 270
    const ctx = canvas.getContext('2d')
    return Array.from({ length: count }, (_, i) => {
      ctx.fillStyle = '#fff'
      ctx.fillRect(0, 0, 480, 270)
      ctx.fillStyle = '#112244'
      ctx.font = 'bold 32px Arial'
      ctx.fillText('Class ' + (i + 1), 40, 75)
      ctx.fillText('May 14', 40, 170)
      return canvas.toDataURL(i % 2 ? 'image/jpeg' : 'image/png', 0.87)
    })
  }, count)
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  for (const [i, data] of images.entries()) {
    const slide = deck.addSlide()
    slide.addImage({ data, x: 0, y: 0, w: '100%', h: '100%' })
    if (i + 1 === overlay) slide.addText('Keep my editable caption', { x: 1, y: 1, w: 5, h: 1 })
    slide.addNotes(privateNote)
  }
  const file = {
    name: 'class.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: await deck.write({ outputType: 'nodebuffer' }),
  }
  return { file, images }
}

async function selectOne(page, file, n) {
  await page.locator('#file').setInputFiles(file)
  if (n === 11) await page.locator('#range').selectOption('7')
  await page.locator('#thumbnails button[value="' + n + '"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText(file.name + ' · ' + n)
  await expect(page.locator('#keep-others')).toBeVisible()
  await expect(page.locator('#keep-others')).not.toBeChecked()
}

async function editDate(page) {
  await expect(page.locator('#draw')).toHaveAttribute('aria-pressed', 'true')
  const rect = await page.locator('#preview').boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.07, rect.y + rect.height * 0.5)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.34, rect.y + rect.height * 0.66)
  await page.mouse.up()
  await page.locator('#value').fill(replacement)
}

async function save(page) {
  const pending = page.waitForEvent('download')
  await page.locator('#export').click()
  const download = await pending
  const parts = unzipSync(await readFile(await download.path()))
  for (const [key, bytes] of Object.entries(parts)) {
    if (key.endsWith('.xml')) expect(strFromU8(bytes), key).not.toContain(privateNote)
  }
  return parts
}

// Follow slide order and image references instead of relying on ZIP entry names.
async function orderedSlides(page, parts) {
  const xml = Object.fromEntries(
    Object.entries(parts)
      .filter(([path]) => /\.(xml|rels)$/.test(path))
      .map(([path, bytes]) => [path, strFromU8(bytes)]),
  )
  return page.evaluate((xml) => {
    const parse = (part) => new DOMParser().parseFromString(xml[part], 'application/xml')
    function target(part, id) {
      const rels = parse(part.replace(/([^/]+)$/, '_rels/$1.rels'))
      const rel = [...rels.documentElement.children].find((el) => el.getAttribute('Id') === id)
      return new URL(rel.getAttribute('Target'), 'https://example.invalid/' + part).pathname.slice(1)
    }
    const root = 'ppt/presentation.xml'
    return [...parse(root).getElementsByTagNameNS('*', 'sldId')].map((slide) => {
      const path = target(root, slide.getAttribute('r:id'))
      const doc = parse(path)
      const [picture] = doc.getElementsByTagNameNS('*', 'blip')
      return {
        path,
        image: target(path, picture.getAttribute('r:embed')),
        boxes: doc.getElementsByTagNameNS('*', 'txBody').length,
      }
    })
  }, xml)
}

test('the real PowerPoint picture demo starts with slide selection and preserves both neighbors', async ({
  page,
}) => {
  await page.goto('/?demo=deck&lang=en')
  await expect(page.locator('#thumbnails canvas')).toHaveCount(3)
  await expect(page.locator('#picker-note')).toContainText('export the whole deck')
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('picture-deck.pptx · 2', { timeout: 60_000 })
  await expect(page.locator('#single')).toBeChecked()
  await expect(page.locator('#lines :checked')).toHaveCount(0)
  await page.locator('#lines .entry').filter({ hasText: /May 14,? 2027/i }).locator('button').click()
  await page.locator('#value').fill(replacement)
  await expect(page.locator('#keep-others')).not.toBeChecked()
  await page.locator('#keep-others').check()
  const output = await save(page)
  const source = unzipSync(await readFile('examples/picture-deck.pptx'))
  const originals = await orderedSlides(page, source)
  const slides = await orderedSlides(page, output)
  expect(slides.map((slide) => slide.boxes)).toEqual([0, 1, 0])
  expect(strFromU8(output[slides[1].path])).toContain('<a:t>July 18</a:t>')
  for (const i of [0, 2]) {
    expect(Buffer.compare(output[slides[i].image], source[originals[i].image])).toBe(0)
  }
})

test('edit slide 11 and keep all 12 slides in order with untouched PNG and JPEG bytes', async ({
  page,
}) => {
  await page.goto('/?lang=en')
  const { file, images } = await makeDeck(page, 12)
  await selectOne(page, file, 11)
  await editDate(page)
  await page.locator('#keep-others').check()
  const output = await save(page)
  await expect(page.locator('#summary')).toHaveText('PPTX ready · 12 slides · 1 text box')
  const slides = await orderedSlides(page, output)
  expect(slides).toHaveLength(12)
  for (const [i, { path, image, boxes }] of slides.entries()) {
    if (i === 10) {
      expect(boxes).toBe(1)
      expect(strFromU8(output[path])).toContain('<a:t>July 18</a:t>')
    } else {
      expect(boxes).toBe(0)
      const original = Buffer.from(images[i].split(',')[1], 'base64')
      expect(Buffer.compare(output[image], original), 'Image on slide ' + (i + 1)).toBe(0)
    }
  }
})

test('an incompatible unselected slide blocks the full export and leaves the edit recoverable', async ({
  page,
}) => {
  await page.goto('/?lang=en')
  const { file } = await makeDeck(page, 12, 12)
  await selectOne(page, file, 2)
  await editDate(page)
  const downloads = []
  page.on('download', (download) => downloads.push(download))
  const keep = page.locator('#keep-others')
  await keep.check()
  await page.locator('#export').click()
  await expect(page.locator('#toast')).toBeVisible()
  await expect(page.locator('#toast')).toContainText(/keep|other slides|remaining|whole|unselected/i)
  await expect(page.locator('#busy')).toBeHidden()
  await expect(page.locator('#result')).toBeHidden()
  await expect(keep).toBeChecked()
  await expect(page.locator('#value')).toHaveValue(replacement)
  expect(downloads).toHaveLength(0)
  await keep.uncheck()
  const output = await save(page)
  expect(downloads).toHaveLength(1)
  await expect(page.locator('#summary')).toHaveText('PPTX ready · 1 slide · 1 text box')
  expect(output['ppt/slides/slide2.xml']).toBeUndefined()
  expect(strFromU8(output['ppt/slides/slide1.xml'])).toContain('<a:t>July 18</a:t>')
})

test('keeping other slides is reset on a demo, new image, PDF or complete selection', async ({
  page,
}) => {
  await page.goto('/?lang=en')
  const { file } = await makeDeck(page, 2)
  const keep = page.locator('#keep-others')
  async function expectReset() {
    await expect(keep).toBeHidden()
    await expect(keep).not.toBeChecked()
  }
  async function enable() {
    await selectOne(page, file, 2)
    await keep.check()
  }
  await expectReset()
  await enable()
  await page.locator('#demo').click()
  await expect(page.locator('#sample')).toBeVisible()
  await expectReset()
  await enable()
  await page.locator('#file').setInputFiles('examples/future-forms.png')
  await expect(page.locator('#pageName')).toHaveText('future-forms.png')
  await expectReset()
  await enable()
  await page.locator('#file').setInputFiles('examples/workshop.pdf')
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pdf · 2')
  await expectReset()
  await enable()
  await page.locator('#file').setInputFiles(file)
  await page.locator('#all-pages').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#filmstrip button')).toHaveCount(2)
  await expectReset()
})

test('editing the first slide keeps all pictures flush with the rounded PowerPoint page', async ({
  page,
}) => {
  const { strToU8, zipSync } = await import('fflate')
  const parts = unzipSync(await readFile('examples/picture-deck.pptx'))
  const slides = [1, 2, 3].map((n) => 'ppt/slides/slide' + n + '.xml')
  // PowerPoint can round the page height independently of its 1600 x 900 raster.
  const size = 'cx="12192000" cy="6861175"'
  for (const path of ['ppt/presentation.xml', ...slides]) {
    const xml = strFromU8(parts[path])
    parts[path] = strToU8(xml.replace('cx="12192000" cy="6858000"', size))
  }
  await page.goto('/?lang=en')
  const file = {
    name: 'rounded.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: Buffer.from(zipSync(parts, { level: 0 })),
  }
  await selectOne(page, file, 1)
  await editDate(page)
  await page.locator('#keep-others').check()
  const output = await save(page)
  expect(strFromU8(output['ppt/presentation.xml'])).toContain('<p:sldSz ' + size)
  for (const path of slides) {
    const picture = strFromU8(output[path]).match(/<p:pic>[\s\S]*?<\/p:pic>/)?.[0]
    expect(picture, path).toContain('<a:off x="0" y="0"')
    expect(picture, path).toContain('<a:ext ' + size)
  }
})
