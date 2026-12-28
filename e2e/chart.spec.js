import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, unzipSync } from 'fflate'

const download = async (page, id) => {
  const wait = page.waitForEvent('download', { timeout: 5000 })
  await page.locator('#' + id).click()
  return readFile(await (await wait).path())
}
test('standalone chart edits, linked data and native PowerPoint export', async ({ page }) => {
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.goto('/chart.html?lang=zh')
  await expect(page.locator('#count')).toContainText('6 根')
  await expect(page.locator('#cells input[type=number]')).toHaveCount(6)
  await expect(page.locator('#cells input[type=number]').last()).toHaveValue('80')
  const area = await page.locator('[data-index="5"]').boundingBox()
  await page.mouse.move(area.x + 12, area.y + 56)
  await page.mouse.down()
  await page.mouse.move(area.x + 12, area.y + 105, { steps: 4 })
  await page.mouse.up()
  expect(
    Number(await page.locator('.cell:last-child input[type=number]').inputValue()),
  ).toBeLessThan(80)
  await page.locator('#restore').click()
  await page.locator('#try').click()
  await expect(page.locator('.cell:last-child input[type=number]')).toHaveValue('45')
  await page.locator('.cell:first-child input').first().fill('一月 & Q1')
  const pptx = unzipSync(await download(page, 'pptx'))
  expect(strFromU8(pptx['ppt/slides/slide1.xml'])).toContain('<c:chart')
  expect(strFromU8(pptx['ppt/charts/chart1.xml'])).toContain('<c:barChart>')
  const book = unzipSync(pptx[Object.keys(pptx).find((k) => k.endsWith('.xlsx'))])
  expect(strFromU8(book['xl/worksheets/sheet1.xml'])).toContain('<c r="B7"><v>45</v>')
  expect(strFromU8(book['xl/sharedStrings.xml'])).toContain('一月 &amp; Q1')
  await page.locator('#line').click()
  const lineDeck = unzipSync(await download(page, 'pptx'))
  expect(
    strFromU8(lineDeck[Object.keys(lineDeck).find((k) => /^ppt\/charts\/chart\d+\.xml$/.test(k))]),
  ).toContain('<c:lineChart>')
  expect(strFromU8(unzipSync(await download(page, 'xlsx'))['xl/worksheets/sheet1.xml'])).toContain(
    '<v>45</v>',
  )
  expect((await download(page, 'csv')).toString()).toContain('"Jun",45')
  await page.locator('#locale').click()
  await expect(page.locator('#count')).toContainText('6 bars')
  await page.setViewportSize({ width: 360, height: 740 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  expect(errors).toEqual([])
  expect(requests.filter((u) => !u.includes('chart.html'))).toEqual([])
})
test('custom horizontal chart uses real pixel lengths and a user-defined baseline', async ({
  page,
}) => {
  await page.goto('/chart.html?lang=en')
  await page.evaluate(async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 500
    canvas.height = 300
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 500, 300)
    ctx.fillStyle = '#285382'
    ;[100, 200, 150].forEach((w, i) => ctx.fillRect(65, 50 + i * 65, w, 45))
    const data = new DataTransfer()
    data.items.add(
      new File([await new Promise((resolve) => canvas.toBlob(resolve))], 'plot.png', {
        type: 'image/png',
      }),
    )
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }))
  })
  await expect(page.locator('#count')).toContainText('3 bars')
  await expect(page.locator('#pptx')).toBeDisabled()
  await page.locator('#known').fill('70')
  await page.locator('#base').fill('50')
  await page.locator('#apply').click()
  await expect(page.locator('#pptx')).toBeEnabled()
  expect((await download(page, 'csv')).toString()).toContain('"1",60\r\n"2",70\r\n"3",65')
  await page
    .locator('.cell input')
    .first()
    .evaluate((el) => {
      const data = new DataTransfer()
      data.setData('text/plain', 'Red\t62\nBlue\t71\nGreen\t0')
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    })
  expect((await download(page, 'csv')).toString()).toContain('"Red",62\r\n"Blue",71\r\n"Green",0')
  await page
    .locator('#file')
    .setInputFiles({ name: 'oops.png', mimeType: 'image/png', buffer: Buffer.from('bad') })
  await expect(page.getByRole('alert')).toContainText('unchanged')
})

test('read a gridline without knowing a bar, cancel restores prior edits', async ({ page }) => {
  await page.goto('/chart.html?lang=en')
  await page.locator('#try').click()
  const original = page.locator('#scan')
  const box = await original.boundingBox()
  await original.click({ position: { x: (box.width * 95) / 840, y: (box.height * 161) / 438 } })
  await expect(page.locator('#ref')).toHaveValue('-1')
  await expect(page.locator('#pptx')).toBeDisabled()
  await page.locator('#restore').click()
  await expect(page.locator('.cell:last-child input[type=number]')).toHaveValue('45')
  await original.click({ position: { x: (box.width * 95) / 840, y: (box.height * 161) / 438 } })
  await page.locator('#known').fill('60')
  await page.locator('#apply').click()
  await expect(page.locator('.cell:last-child input[type=number]')).toHaveValue('80')
})
