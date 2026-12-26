// Exercise the release artifact exactly as a user opens it, without a web server.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import config from '../playwright.config.js'

const documentURL = new URL('../dist/SlidePeel.html', import.meta.url)
const example = (name) => fileURLToPath(new URL('../examples/' + name, import.meta.url))
const browser = await chromium.launch(config.use.launchOptions)
try {
  const context = await browser.newContext({ offline: true, locale: 'en-US', serviceWorkers: 'block' })
  const page = await context.newPage()
  page.setDefaultTimeout(10_000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text().slice(0, 200))
  })
  page.on('request', (request) => {
    const url = request.url()
    if (url !== documentURL.href && !/^(data|blob):/.test(url)) errors.push('Unexpected request ' + url)
  })
  await page.goto(documentURL.href)
  const byId = (id) => page.locator('#' + id)
  async function download(locator) {
    const pending = page.waitForEvent('download')
    await locator.click()
    const file = await pending
    return { name: file.suggestedFilename(), bytes: await readFile(await file.path()) }
  }

  await byId('value').waitFor()
  assert.equal(await byId('value').inputValue(), 'May 14, 2027')
  for (const id of ['manual', 'language', 'scan'])
    assert(await byId(id).isHidden(), id + ' should be hidden')
  for (const [key, file] of [
    ['source', 'future-forms.png'],
    ['output', 'date-only.pptx'],
  ]) {
    const { name, bytes } = await download(page.locator(`[data-t="${key}"]`))
    assert.equal(name, file)
    assert(bytes.equals(await readFile(example(file))), 'Embedded file differs from ' + file)
  }
  await byId('locale').click()
  assert.equal(await page.locator('html').getAttribute('lang'), 'zh-CN')
  assert.equal(await byId('open').innerText(), '打开文件')
  assert.match(await page.locator('[data-t="privacy"]').textContent(), /离线/)
  await byId('file').setInputFiles(example('future-forms.png'))
  await page.locator('#draw[aria-pressed=true]').waitFor()
  const rect = await byId('preview').boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.05, rect.y + rect.height * 0.74)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.28, rect.y + rect.height * 0.81)
  await page.mouse.up()
  await byId('value').fill('6 月 9 日')
  const { bytes } = await download(byId('export'))
  const files = unzipSync(bytes)
  const xml = strFromU8(files['ppt/slides/slide1.xml'])
  assert(!files['ppt/slides/slide2.xml'])
  assert.match(xml, /<p:pic>/)
  assert.equal(xml.match(/<p:txBody>/g)?.length, 1)
  assert(xml.includes('<a:t>6 月 9 日</a:t>'))
  assert.deepEqual(errors, [])
  console.log(
    'Portable editor passed: file URL, offline samples, manual PNG edit, one editable PPTX text box',
  )
} finally {
  await browser.close()
}
