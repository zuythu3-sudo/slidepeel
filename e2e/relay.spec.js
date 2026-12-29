import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
const example = 'examples/relay.pptx'
const sheet = 'xl/worksheets/sheet1.xml'
const xml = (files, key) => strFromU8(files[key])
async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  return readFile(await file.path())
}
test('one value changes three slides, protected parts stay identical', async ({ page }) => {
  await page.goto('/relay.html?lang=zh')
  await page.context().setOffline(true)
  const files = unzipSync(await readFile(example))
  const book = Object.keys(files).find((k) => k.endsWith('.xlsx'))
  expect((await download(page, '#extract')).equals(Buffer.from(files[book]))).toBe(true)
  await page.click('#try')
  await expect(page.locator('#amount')).toHaveValue('5260')
  await expect(page.locator('.kpi b')).toHaveText('5,260')
  await expect(page.locator('.hit')).toHaveText('5,260')
  await expect(page.locator('#others b')).toHaveText('3,840')
  await expect(page.locator('#follow')).toBeHidden()
  const out = unzipSync(await download(page, '#save'))
  await expect(page.locator('#follow')).toBeVisible()
  await expect(page.locator('#follow a').first()).toHaveAttribute(
    'href',
    'https://github.com/zuythu3-sudo/slidepeel/issues/1',
  )
  const chart = 'ppt/charts/chart1.xml',
    first = 'ppt/slides/slide1.xml',
    table = 'ppt/slides/slide3.xml'
  expect(Object.keys(out).sort()).toEqual(Object.keys(files).sort())
  expect(
    Object.keys(files)
      .filter((k) => !Buffer.from(files[k]).equals(out[k]))
      .sort(),
  ).toEqual([first, table, book, chart].sort())
  expect(xml(out, first)).toContain('5,260')
  expect(xml(out, table)).toContain('5,260')
  expect(xml(out, chart)).toContain('>5260<')
  expect(xml(unzipSync(out[book]), sheet)).toContain('>5260<')
  await page.click('#reset')
  await expect(page.locator('#follow')).toBeHidden()
  await expect(page.locator('.kpi b')).toHaveText('3,840')
  await page.setViewportSize({ width: 375, height: 850 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
test('user files need review, unrelated sheet labels do not match and repeat export is clean', async ({
  page,
}) => {
  await page.goto('/relay.html?lang=en')
  await page.setInputFiles('#file', example)
  await expect(page.locator('#others .row')).toHaveCount(3)
  const book = unzipSync(await readFile('examples/june.xlsx'))
  const key = 'xl/sharedStrings.xml'
  book[key] = strToU8(xml(book, key).replaceAll('Orders', 'Sales'))
  await page.setInputFiles('#book', {
    name: 'bad.xlsx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync(book)),
  })
  await expect(page.locator('#error')).toContainText('No changed')
  await page.setInputFiles('#book', 'examples/june.xlsx')
  await expect(page.locator('#amount')).toHaveValue('5260')
  await page.locator('#others input').first().click()
  const updated = unzipSync(await download(page, '#save'))
  expect(xml(updated, 'ppt/slides/slide1.xml')).toContain('5,260')
  expect(xml(updated, 'ppt/slides/slide3.xml')).toContain('3,840')
  await page.locator('#pages input').click()
  await page.fill('#amount', '913')
  const other = unzipSync(await download(page, '#save'))
  expect(xml(other, 'ppt/slides/slide1.xml')).toContain('3,840')
  expect(xml(other, 'ppt/charts/chart1.xml')).toContain('>913<')
})
test('drag a bar and preserve formula input', async ({ page }) => {
  await page.goto('/relay.html?lang=en')
  const bar = await page.locator('.drag').boundingBox()
  await page.mouse.move(bar.x + 5, bar.y + 6)
  await page.mouse.down()
  await page.mouse.move(bar.x + 5, bar.y + 30, { steps: 5 })
  await page.mouse.up()
  expect(Number(await page.inputValue('#amount'))).toBeLessThan(3840)
  const files = unzipSync(await readFile(example))
  const key = Object.keys(files).find((k) => k.endsWith('.xlsx'))
  const book = unzipSync(files[key])
  book[sheet] = strToU8(xml(book, sheet).replace('<v>3840</v>', '<f>1920*2</f><v>3840</v>'))
  files[key] = zipSync(book)
  await page.setInputFiles('#file', {
    name: 'formula.pptx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync(files)),
  })
  await expect(page.locator('#point option')).toHaveCount(5)
  await expect(page.locator('#cell')).toContainText('B6')
})
