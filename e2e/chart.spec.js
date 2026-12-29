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
  await page.locator('#file').setInputFiles({
    name: 'oops.png',
    mimeType: 'image/png',
    buffer: Buffer.from('bad'),
  })
  await expect(page.getByRole('alert')).toContainText('unchanged')
})

test('read a gridline without knowing a bar, cancel restores prior edits', async ({ page }) => {
  await page.goto('/chart.html?lang=en')
  await page.locator('#try').click()
  const original = page.locator('#scan')
  const box = await original.boundingBox()
  await original.click({
    position: { x: (box.width * 95) / 840, y: (box.height * 161) / 438 },
  })
  await expect(page.locator('#ref')).toHaveValue('-1')
  await expect(page.locator('#pptx')).toBeDisabled()
  await page.locator('#restore').click()
  await expect(page.locator('.cell:last-child input[type=number]')).toHaveValue('45')
  await original.click({
    position: { x: (box.width * 95) / 840, y: (box.height * 161) / 438 },
  })
  await page.locator('#known').fill('60')
  await page.locator('#apply').click()
  await expect(page.locator('.cell:last-child input[type=number]')).toHaveValue('80')
})

test('pair adjacent bars, reuse category names and keep both series editable', async ({ page }) => {
  await page.goto('/chart.html?lang=en')
  await page.evaluate(async () => {
    const c = document.createElement('canvas')
    c.width = 540
    c.height = 360
    const ctx = c.getContext('2d')
    ctx.fillStyle = 'white'
    ctx.fillRect(0, 0, 540, 360)
    ;[110, 90, 130, 150, 180, 120, 200, 160].forEach((h, i) => {
      ctx.fillStyle = i % 2 ? '#d85e23' : '#24558d'
      ctx.fillRect(42 + Math.floor(i / 2) * 120 + 42 * (i % 2), 290 - h, 42, h)
    })
    const data = new DataTransfer()
    data.items.add(
      new File([await new Promise((r) => c.toBlob(r))], 'pair.png', {
        type: 'image/png',
      }),
    )
    document.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data }))
  })
  await expect(page.locator('#count')).toContainText('8 bars')
  await page.locator('#pair').check()
  await expect(page.locator('#svg')).toBeDisabled()
  await page.locator('#known').fill('20')
  await page.locator('#apply').click()
  await page.locator('#first').fill('2025')
  await page.locator('#second').fill('2025')
  await expect(page.locator('#pptx')).toBeDisabled()
  await page.locator('#second').fill('2026')
  await page.locator('#title').fill('A & B <chart>')
  await page
    .locator('.cell input')
    .first()
    .evaluate((el) => {
      const data = new DataTransfer()
      data.setData('text/plain', 'Q1\nQ2\nQ3\nQ4')
      el.dispatchEvent(new ClipboardEvent('paste', { clipboardData: data, bubbles: true }))
    })
  expect((await download(page, 'csv')).toString()).toContain(
    'Category,"2025","2026"\r\n"Q1",11,9\r\n"Q2",13,15\r\n"Q3",18,12\r\n"Q4",20,16',
  )
  const svg = (await download(page, 'svg')).toString()
  expect(svg).toContain('A &amp; B &lt;chart')
  expect(svg).toContain('>Q4</text>')
  expect(svg).not.toContain('<image')
  const z = unzipSync(await download(page, 'pptx'))
  const chart = strFromU8(z['ppt/charts/chart1.xml'])
  expect(chart.match(/<c:ser>/g)).toHaveLength(2)
  const book = unzipSync(z[Object.keys(z).find((k) => k.endsWith('.xlsx'))])
  expect(strFromU8(book['xl/worksheets/sheet1.xml'])).toContain('<c r="C5"><v>16</v>')
  await page.locator('#line').click()
  await expect(page.locator('#plot polyline')).toHaveCount(2)
  await page.locator('#pair').uncheck()
  await page.locator('#pair').check()
  await expect(page.locator('.cell input').first()).toHaveValue('Q1')
  await page.setViewportSize({ width: 360, height: 760 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  await page.locator('#demo').click()
  await expect(page.locator('#pair')).toBeHidden()
  await expect(page.locator('#pair')).not.toBeChecked()
})

test('paired deep link edits only February Sales, with the sample embedded', async ({ page }) => {
  const requests = []
  page.on('request', (r) => requests.push(r.url()))
  await page.goto('/chart.html?lang=zh&demo=pairs')
  await expect(page.locator('#try')).toHaveText('二月销售额 → 7')
  await expect(page.locator('#pair')).toBeChecked()
  await expect(page.locator('#title')).toHaveValue('销售额与成本')
  expect(requests.filter((s) => s.startsWith('http') && !s.includes('chart.html'))).toEqual([])
  const values = () =>
    page.locator('.cell input[type=number]').evaluateAll((els) => els.map((el) => el.valueAsNumber))
  expect(await values()).toEqual([1, 2, 4, 3, 6, 5])
  await page.setViewportSize({ width: 360, height: 760 })
  await page.locator('#try').click()
  expect(await values()).toEqual([1, 2, 7, 3, 6, 5])
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
  const deck = unzipSync(await download(page, 'pptx'))
  const sheet = strFromU8(
    unzipSync(deck[Object.keys(deck).find((k) => k.endsWith('.xlsx'))])['xl/worksheets/sheet1.xml'],
  )
  expect(sheet).toContain('<c r="B3"><v>7</v>')
  expect(sheet).toContain('<c r="C3"><v>3</v>')
  await page.locator('#locale').click()
  await expect(page.locator('#title')).toHaveValue('Sales and costs')
  await page.locator('#try').click()
  expect(await values()).toEqual([1, 2, 4, 3, 6, 5])
  await page.locator('#demo').click()
  await expect(page.locator('#pair')).not.toBeChecked()
  await page.locator('#pairsDemo').click()
  await expect(page.locator('#try')).toHaveText('Feb Sales → 7')
})
