// Open the actual download under file: with a fresh profile and no network.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { chromium } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import config from '../playwright.config.js'

const file = new URL('../dist/SlidePeel-Full.html', import.meta.url)
const browser = await chromium.launch(config.use.launchOptions)
try {
  const page = await browser.newPage({ offline: true, locale: 'zh-CN', serviceWorkers: 'block' })
  const errors = []
  page.on('pageerror', (err) => errors.push(err.message))
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().startsWith('Warning: Parameter not found: '))
      errors.push(msg.text().slice(0, 200))
  })
  page.on('request', (req) => {
    if (req.url() !== file.href && !/^(data|blob):/.test(req.url()))
      errors.push(req.url().slice(0, 200))
  })
  const byId = (id) => page.locator('#' + id)
  page.setDefaultTimeout(15_000)
  try {
    await page.goto(file.href)
    assert(await byId('single').isChecked())
    assert.equal(await byId('language').inputValue(), 'chi_sim+eng')
    await byId('try-pdf').click()
    await page.locator('#thumbnails canvas').nth(1).waitFor()
    await page.locator('#thumbnails button[value="2"]').click()
    await byId('open-pages').click()
    await byId('pageName').filter({ hasText: 'workshop.pdf · 2' }).waitFor({ timeout: 60_000 })
    const date = page.locator('#lines .entry').filter({ hasText: /May 14,? 2027/i })
    assert.equal(await date.count(), 1)
    assert.equal(await page.locator('#lines :checked').count(), 0)
    await date.locator('button').click()
    await byId('value').fill('6 月 9 日')
    const pending = page.waitForEvent('download')
    await byId('export').click()
    const deck = unzipSync(await readFile(await (await pending).path()))
    assert(!deck['ppt/slides/slide2.xml'])
    const xml = strFromU8(deck['ppt/slides/slide1.xml'])
    assert.equal(xml.match(/<p:txBody>/g)?.length, 1)
    assert(xml.includes('<a:t>6 月 9 日</a:t>'))
    // Re-open a real PDF after the first worker has released its document.
    await byId('file').setInputFiles('examples/workshop.pdf')
    await page.locator('#thumbnails canvas').nth(1).waitFor()
    await byId('cancel-pages').click()
    await byId('try-deck').click()
    await page.locator('#thumbnails canvas').nth(2).waitFor()
    await page.locator('#thumbnails button[value="2"]').click()
    await byId('open-pages').click()
    await byId('pageName').filter({ hasText: 'picture-deck.pptx · 2' }).waitFor({ timeout: 60_000 })
    assert.equal(await date.count(), 1)
    assert(await byId('keep-others').isVisible())
    assert(!(await byId('keep-others').isChecked()))
    await byId('locale').click()
    assert.equal(await byId('language').inputValue(), 'eng')
    await byId('file').setInputFiles('examples/future-forms.png')
    await byId('pageName').filter({ hasText: 'future-forms.png' }).waitFor({ timeout: 60_000 })
    assert.equal(await date.count(), 1)
    assert.equal(await page.locator('#lines :checked').count(), 0)
  } catch (error) {
    console.error(
      errors,
      await byId('toast').textContent(),
      (await byId('lines').innerText()).slice(0, 180),
    )
    throw error
  }
  assert.deepEqual(errors, [])
  console.log(
    'Full editor passed offline: PDF, picture deck, Chinese + English OCR, native PPTX date, PDF reopen',
  )
} finally {
  await browser.close()
}
