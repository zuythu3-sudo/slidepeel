import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { unzipSync, strFromU8 } from 'fflate'

async function getFile(page, id) {
  const ready = page.waitForEvent('download')
  await page.locator(id).click()
  const download = await ready
  return { name: download.suggestedFilename(), data: await readFile(await download.path()) }
}

const preview = (page) => page.locator('#preview').evaluate((canvas) => canvas.toDataURL())

async function pixels(page, base64) {
  return page.evaluate(async (src) => {
    const img = new Image()
    img.src = 'data:image/png;base64,' + src
    await img.decode()
    const copy = document.createElement('canvas')
    copy.width = img.naturalWidth
    copy.height = img.naturalHeight
    copy.getContext('2d').drawImage(img, 0, 0)
    return copy.toDataURL()
  }, base64)
}

test('PNG and clipboard export the edited pixels even in Original view', async ({ page }) => {
  await page.goto('/?demo=date&lang=en')
  await page.locator('#value').fill('June 8, 2027')
  const edited = await preview(page)
  await page.locator('#original').click()
  const before = await preview(page)
  expect(edited !== before).toBe(true)
  const file = await getFile(page, '#png')
  expect(file.name).toBe('SlidePeel-1.png')
  expect((await pixels(page, file.data.toString('base64'))) === edited).toBe(true)
  await page.evaluate(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async write([item]) {
          const blob = await item.getType('image/png')
          const reader = new FileReader()
          reader.onload = () => {
            window.savedImage = reader.result
          }
          reader.readAsDataURL(blob)
        },
      },
    })
  })
  await page.locator('#copy-png').click()
  await page.waitForFunction(() => !!window.savedImage)
  const copied = await page.evaluate(() => window.savedImage.split(',')[1])
  expect((await pixels(page, copied)) === edited).toBe(true)
  expect((await preview(page)) === before).toBe(true)
  await expect(page.locator('#result')).toBeHidden()
})

test('a denied clipboard leaves PNG download available for the second page', async ({ page }) => {
  await page.goto('/?demo=pdf&lang=zh')
  await page.locator('#all-pages').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await page.locator('#filmstrip button').nth(1).click()
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        async write() {
          throw new Error('denied')
        },
      },
    }),
  )
  await page.locator('#copy-png').click()
  await expect(page.locator('#toast')).toContainText('PNG')
  const file = await getFile(page, '#png')
  expect(file.name).toBe('SlidePeel-2.png')
  expect((await pixels(page, file.data.toString('base64'))) === (await preview(page))).toBe(true)
})

test('drag keeps the original repair fixed and exports the moved text at its new coordinates', async ({
  page,
}) => {
  await page.goto('/?demo=date&lang=en')
  const line = page.locator('.area[aria-pressed=true]')
  const canvas = page.locator('#preview')
  const box = await line.boundingBox()
  const paper = await canvas.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const original = await preview(page)
  const coord = () => line.evaluate((el) => Math.round(parseFloat(el.style.left) * 16))
  const initial = await coord()
  await page.mouse.move(x, y)
  await page.mouse.down()
  await page.mouse.move(x + paper.width * 0.25, y, { steps: 4 })
  await page.mouse.up()
  const moved = await coord()
  expect(Math.abs(moved - initial - 400)).toBeLessThanOrEqual(1)
  await expect(page.locator('#restore-position')).toBeVisible()
  const darkPixels = await canvas.evaluate((el, offset) => {
    const data = el.getContext('2d').getImageData(offset, 665, 335, 52).data
    let count = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] < 110) count++
    return count
  }, initial)
  expect(darkPixels).toBeLessThan(15)
  await line.press('ArrowRight')
  await line.press('Shift+ArrowRight')
  expect(await coord()).toBe(moved + 11)
  const file = await getFile(page, '#export')
  const xml = strFromU8(unzipSync(file.data)['ppt/slides/slide1.xml'])
  const pos = xml.match(/<p:sp>.*?<a:off x="(\d+)"/s)
  expect(Number(pos[1])).toBe((moved + 11) * 7620)
  expect(xml).toContain('June 9, 2027')
  const image = await getFile(page, '#png')
  expect((await pixels(page, image.data.toString('base64'))) === (await preview(page))).toBe(true)
  await page.locator('#restore-position').click()
  expect(await coord()).toBe(initial)
  await expect(page.locator('#restore-position')).toBeHidden()
  expect((await preview(page)) === original).toBe(true)
})

test('Escape cancels a live drag and the original location stays editable', async ({ page }) => {
  await page.goto('/?demo=date&lang=en')
  const line = page.locator('.area[aria-pressed=true]')
  const box = await line.boundingBox()
  const initial = await preview(page)
  await page.mouse.move(box.x + 7, box.y + 7)
  await page.mouse.down()
  await page.mouse.move(box.x + 40, box.y + 20, { steps: 3 })
  expect((await preview(page)) !== initial).toBe(true)
  await page.keyboard.press('Escape')
  await page.mouse.up()
  expect((await preview(page)) === initial).toBe(true)
  await line.click()
  await expect(page.locator('#value')).toBeFocused()
})

test('dragging an enlarged letter respects the ink at the page edge', async ({ page }) => {
  await page.goto('/?demo=date&lang=en')
  await page.locator('#value').fill('A')
  await page.locator('#font').fill('180')
  const line = page.locator('.area[aria-pressed=true]')
  const paper = await page.locator('#preview').boundingBox()
  const box = await line.boundingBox()
  await page.mouse.move(box.x + 5, box.y + 5)
  await page.mouse.down()
  await page.mouse.move(box.x + 5, paper.y + paper.height + 4, { steps: 3 })
  await page.mouse.up()
  const remaining = await line.evaluate((el) => {
    const canvas = document.getElementById('preview')
    const m = canvas.getContext('2d').measureText('A')
    const center = ((parseFloat(el.style.top) + parseFloat(el.style.height) / 2) * canvas.height) / 100
    return canvas.height - center - (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent) / 2
  })
  expect(remaining).toBeGreaterThanOrEqual(-0.01)
  expect(remaining).toBeLessThan(1.01)
  await page.locator('#font').fill('240')
  await expect(page.locator('#hint')).toContainText('page edge')
  await line.press('ArrowUp')
  await expect(page.locator('#hint')).not.toContainText('page edge')
  await page.locator('#value').fill('This line is much too long to fit on the entire page')
  await expect(page.locator('#hint')).toContainText('page edge')
  await page.locator('#restore-position').click()
  await expect(page.locator('#restore-position')).toBeHidden()
  await expect(page.locator('#font')).toHaveValue('240')
})
