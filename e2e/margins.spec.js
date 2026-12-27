import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import PptxGenJS from 'pptxgenjs'

async function makeDeck(page, placements) {
  await page.goto('/?lang=en')
  const data = await page.evaluate(() => {
    const canvas = document.createElement('canvas')
    canvas.width = 720
    canvas.height = 405
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#88ccff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#112244'
    ctx.font = 'bold 32px Arial'
    ctx.fillText('May 14', 80, 206)
    return canvas.toDataURL()
  })
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  for (const placement of placements)
    deck.addSlide().addImage({ data, w: '90%', h: '90%', ...placement })
  return {
    data,
    file: {
      name: 'lesson.pptx',
      mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
      buffer: await deck.write({ outputType: 'nodebuffer' }),
    },
  }
}

// Sample both sides of all four edges of slide 2, inset at (7%, 3%).
async function checkMargins(page, image) {
  const colors = await page.locator('#preview').evaluate(async (canvas, image) => {
    if (image) {
      const img = new Image()
      img.src = image
      await img.decode()
      canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      canvas.getContext('2d').drawImage(img, 0, 0)
    }
    const ctx = canvas.getContext('2d')
    const at = (x, y) => [
      ...ctx.getImageData((canvas.width * x) / 100, (canvas.height * y) / 100, 1, 1).data,
    ]
    return [
      at(6, 50),
      at(8, 50),
      at(98, 50),
      at(96, 50),
      at(50, 2),
      at(50, 4),
      at(50, 94),
      at(50, 92),
    ]
  }, image)
  const white = [255, 255, 255, 255]
  const blue = [136, 204, 255, 255]
  expect(colors).toEqual([white, blue, white, blue, white, blue, white, blue])
}

function picture(parts, n, expected) {
  const xml = strFromU8(parts['ppt/slides/slide' + n + '.xml'])
  const pic = xml.match(/<p:pic>[\s\S]*?<\/p:pic>/)[0]
  const dimensions = [...pic.matchAll(/\b(?:x|y|cx|cy)="(-?\d+)"/g)].map((m) => Number(m[1]))
  expect(dimensions).toHaveLength(4)
  dimensions.forEach((value, i) => expect(Math.abs(value - expected[i])).toBeLessThanOrEqual(1))
  const id = pic.match(/r:embed="([^"]+)"/)[1]
  const rels = strFromU8(parts['ppt/slides/_rels/slide' + n + '.xml.rels'])
  const path = rels.split('Id="' + id + '"')[1].match(/Target="\.\.\/(media\/[^"]+)"/)[1]
  return { xml, bytes: parts['ppt/' + path] }
}

test('edit one inset picture and preserve the other picture and its position', async ({ page }) => {
  const { data, file } = await makeDeck(page, [
    { x: '3%', y: '7%' },
    { x: '7%', y: '3%' },
  ])
  await page.locator('#file').setInputFiles(file)
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('lesson.pptx · 2')
  await checkMargins(page)
  const rect = await page.locator('#preview').boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.14, rect.y + rect.height * 0.4)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.35, rect.y + rect.height * 0.51)
  await page.mouse.up()
  await page.locator('#value').fill('June 9')
  await page.locator('#keep-others').check()
  const pending = page.waitForEvent('download')
  await page.locator('#export').click()
  const output = unzipSync(await readFile(await (await pending).path()))
  const w = 12192000,
    h = 6858000
  expect(strFromU8(output['ppt/presentation.xml'])).toContain('<p:sldSz cx="12192000" cy="6858000"')
  const other = picture(output, 1, [0.03 * w, 0.07 * h, 0.9 * w, 0.9 * h])
  expect(Buffer.compare(other.bytes, Buffer.from(data.split(',')[1], 'base64'))).toBe(0)
  expect(other.xml).not.toContain('<p:txBody>')
  const edited = picture(output, 2, [0, 0, w, h])
  expect(edited.xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(edited.xml).toContain('<a:t>June 9</a:t>')
  await checkMargins(page, 'data:image/png;base64,' + Buffer.from(edited.bytes).toString('base64'))
})

test('round-trip a nonstandard page size and a plain white master theme', async ({ page }) => {
  const { file } = await makeDeck(page, [
    { x: '5%', y: '5%' },
    { x: '0%', y: '10%' },
  ])
  const parts = unzipSync(file.buffer)
  const master = 'ppt/slideMasters/slideMaster1.xml'
  const bg =
    '<p:bg><p:bgPr><a:solidFill><a:schemeClr val="bg1"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>'
  parts[master] = strToU8(strFromU8(parts[master]).replace('<p:spTree>', bg + '<p:spTree>'))
  const pres = 'ppt/presentation.xml'
  parts[pres] = strToU8(
    strFromU8(parts[pres]).replace('12192000" cy="6858000', '16256000" cy="9144000'),
  )
  const open = () =>
    page.locator('#file').setInputFiles({ ...file, buffer: Buffer.from(zipSync(parts)) })
  await open()
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await page.locator('#keep-others').check()
  page.once('dialog', (d) => d.accept())
  const pending = page.waitForEvent('download')
  await page.locator('#export').click()
  const output = unzipSync(await readFile(await (await pending).path()))
  expect(strFromU8(output[pres])).toContain('cx="16256000" cy="9144000"')
  picture(output, 1, [609600, 342900, 10972800, 6172200])
  const theme = 'ppt/theme/theme1.xml'
  parts[theme] = strToU8(strFromU8(parts[theme]).replace('lastClr="FFFFFF"', 'lastClr="FF8800"'))
  await open()
  await expect(page.locator('#thumbnails button[value="1"]')).toContainText('Unavailable')
})

test('reject out-of-bounds, distorted and colored-master pictures', async ({ page }) => {
  const { file } = await makeDeck(page, [
    { x: '12%', y: '5%' },
    { x: '5%', y: '5%', h: '70%' },
    { x: '5%', y: '5%' },
  ])
  const button = (n) => page.locator('#thumbnails button[value="' + n + '"]')
  await page.locator('#file').setInputFiles(file)
  await expect(button(3)).toBeEnabled()
  await expect(button(1)).toBeDisabled()
  await expect(button(2)).toBeDisabled()
  await page.locator('#cancel-pages').click()

  // The same valid inset picture would lose its colored surround on a white canvas.
  const parts = unzipSync(file.buffer)
  const master = 'ppt/slideMasters/slideMaster1.xml'
  const fill = '<a:solidFill><a:srgbClr val="006622"/></a:solidFill>'
  parts[master] = strToU8(
    strFromU8(parts[master]).replace(
      '<p:spTree>',
      '<p:bg><p:bgPr>' + fill + '</p:bgPr></p:bg><p:spTree>',
    ),
  )
  await page.locator('#file').setInputFiles({ ...file, buffer: Buffer.from(zipSync(parts)) })
  await expect(button(3)).toContainText('Unavailable')
  await expect(button(3)).toBeDisabled()
})
