import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'

async function openLab(page, baseURL) {
  const url = new URL('/date-lab.html?lang=en', baseURL).href
  const unexpected = []
  await page.context().route(/^https?:\/\//, (route) => {
    const request = route.request()
    if (request.url() === url && request.method() === 'GET') return route.continue()
    unexpected.push(request.method() + ' ' + request.url())
    return route.abort()
  })
  await page.goto(url)
  await expect(page.locator('#edited')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#date')).toHaveValue('2027-06-09')
  await expect(page.locator('#pptx')).toBeEnabled()
  return unexpected
}

async function download(page, selector) {
  const pending = page.waitForEvent('download')
  await page.locator(selector).click()
  const file = await pending
  return readFile(await file.path())
}

test('date lab changes just the editable date in the sample deck and exports the edited PNG', async ({
  page,
  baseURL,
}) => {
  const unexpected = await openLab(page, baseURL)
  const poster = page.locator('#poster')
  const preview = () => poster.evaluate((canvas) => canvas.toDataURL())
  expect(await poster.evaluate((canvas) => [canvas.width, canvas.height])).toEqual([1600, 900])
  const initial = await preview()
  await page.locator('#original').click()
  await expect(page.locator('#original')).toHaveAttribute('aria-pressed', 'true')
  const original = await preview()
  await page.locator('#background').click()
  await expect(page.locator('#background')).toHaveAttribute('aria-pressed', 'true')
  const background = await preview()
  expect(new Set([initial, original, background]).size).toBe(3)

  const date = page.locator('#date')
  await date.fill('')
  await expect(page.locator('#pptx')).toBeDisabled()
  await date.fill('2028-02-29')
  await expect(page.locator('#edited')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#background')).toHaveAttribute('aria-pressed', 'false')
  expect((await preview()) !== initial).toBe(true)

  const sample = unzipSync(await readFile(new URL('../examples/date-only.pptx', import.meta.url)))
  const deck = unzipSync(await download(page, '#pptx'))
  const slide = 'ppt/slides/slide1.xml'
  const xml = strFromU8(deck[slide])
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(xml).toContain('<a:t>Feb 29, 2028</a:t>')
  expect(xml).toBe(strFromU8(sample[slide]).replace('June 9, 2027', 'Feb 29, 2028'))
  expect(Object.keys(deck).sort()).toEqual(Object.keys(sample).sort())
  for (const key in sample) {
    if (key !== slide) expect(Buffer.compare(deck[key], sample[key]), key).toBe(0)
  }

  const png = await download(page, '#png')
  const matches = await poster.evaluate(async (canvas, base64) => {
    const image = new Image()
    image.src = 'data:image/png;base64,' + base64
    await image.decode()
    const copy = document.createElement('canvas')
    copy.width = image.naturalWidth
    copy.height = image.naturalHeight
    copy.getContext('2d').drawImage(image, 0, 0)
    return copy.toDataURL() === canvas.toDataURL()
  }, png.toString('base64'))
  expect(matches).toBe(true)
  expect(unexpected).toEqual([])
})

test('date lab fits a phone and links to the editor in both languages', async ({ page, baseURL }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  const unexpected = await openLab(page, baseURL)
  for (const lang of ['en', 'zh']) {
    if (lang === 'zh') await page.locator('#locale').click()
    await expect(page.locator('html')).toHaveAttribute('lang', lang === 'zh' ? 'zh-CN' : 'en')
    await expect(page.locator('#try-own')).toHaveAttribute(
      'href',
      'https://zuythu3-sudo.github.io/slidepeel/?mode=single&lang=' + lang,
    )
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  }
  expect(unexpected).toEqual([])
})
