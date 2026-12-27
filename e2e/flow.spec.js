import { readFile } from 'node:fs/promises'
import { test as base, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'
import PptxGenJS from 'pptxgenjs'

// Intercept before navigation, including requests made by the OCR worker.
const test = base.extend({
  assets: [
    async ({ context, baseURL }, use) => {
      const paths = []
      const blocked = []
      await context.route(/^https?:\/\//, (route) => {
        const request = route.request()
        const url = new URL(request.url())
        if (url.origin !== baseURL || request.method() !== 'GET') {
          blocked.push(request.method() + ' ' + url.href)
          return route.abort()
        }
        paths.push(url.pathname)
        return route.continue()
      })
      await use(paths)
      expect(blocked, 'Only same-origin asset downloads are allowed').toEqual([])
    },
    { auto: true },
  ],
})

test.beforeEach(async ({ page }) => {
  await page.goto('/?lang=en')
  await expect(page.locator('#value')).toHaveValue('May 14, 2027')
})

async function exportFiles(page) {
  const downloaded = page.waitForEvent('download')
  await page.locator('#export').click()
  const download = await downloaded
  expect(download.suggestedFilename()).toMatch(/\.pptx$/i)
  return unzipSync(await readFile(await download.path()))
}

async function exportSlide(page) {
  const files = await exportFiles(page)
  expect(files['ppt/slides/slide2.xml']).toBeUndefined()
  const xml = strFromU8(files['ppt/slides/slide1.xml'])
  expect(xml).toContain('<p:pic>')
  expect(xml).toContain('<p:txBody>')
  return xml
}

test('edit a pre-marked line and export it without loading OCR', async ({ page, assets }) => {
  await page.locator('#value').fill('June 24, 2027')
  const xml = await exportSlide(page)
  expect(xml).toContain('<a:t>June 24, 2027</a:t>')
  expect(xml).not.toContain('May 14, 2027')
  expect(assets.filter((path) => path.startsWith('/ocr/'))).toEqual([])
})

test('only the chosen date becomes a text box', async ({ page }) => {
  await page.locator('#only').click()
  await page.locator('#value').fill('June 9, 2027')
  await expect(page.locator('#count')).toHaveText('1 / 5')
  await page.locator('#original').click()
  await page.locator('#edit').click()
  const xml = await exportSlide(page)
  expect(xml).toContain('<a:t>June 9, 2027</a:t>')
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
})

test.describe('touchscreen line selection', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 800 } })

  test('tapping original text previews the choice without replacing a draft', async ({ page }) => {
    await page.goto('/?demo=date&lang=en')
    const targets = page.locator('#targets')
    const city = targets.getByRole('button', { name: 'Oslo, Norway' })
    const pixels = () => page.locator('#preview').evaluate((canvas) => canvas.toDataURL())
    await page.locator('#value').fill('June 16, 2027')
    await expect(city).toHaveCSS('outline-style', 'none')
    await expect(city).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)')
    const before = await pixels()
    await city.tap()
    await expect(city).toHaveAttribute('aria-pressed', 'true')
    await expect(page.locator('#value')).toBeDisabled()
    await expect(page.locator('#only')).toBeFocused()
    await expect(page.locator('#only')).toBeInViewport()
    await expect(page.locator('#hint')).toContainText('Only this line')
    await expect(page.locator('#count')).toHaveText('1 / 5')
    expect((await pixels()) === before).toBe(true)
    const unchanged = await exportSlide(page)
    expect(unchanged.match(/<p:txBody>/g)).toHaveLength(1)
    expect(unchanged).toContain('<a:t>June 16, 2027</a:t>')

    await page.locator('#only').tap()
    await expect(page.locator('#value')).toBeFocused()
    await page.locator('#value').fill('Bergen')
    const switched = await exportSlide(page)
    expect(switched.match(/<p:txBody>/g)).toHaveLength(1)
    expect(switched).toContain('<a:t>Bergen</a:t>')

    // The target follows the visible original, while the input retains the user's draft.
    await targets.getByRole('button', { name: 'May 14, 2027' }).tap()
    await page.locator('#only').tap()
    await expect(page.locator('#value')).toHaveValue('June 16, 2027')
    expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
  })
})

test('keyboard users can select an unchecked line and keep other changes', async ({ page }) => {
  await page.goto('/?demo=date&lang=zh')
  await page.locator('#original').click()
  await expect(page.locator('#targets')).toBeHidden()
  await page.locator('#edit').click()
  await page.keyboard.press('Tab')
  await page.keyboard.press('Tab')
  const title = page.locator('#targets').getByRole('button', { name: 'Future' })
  await expect(title).toBeFocused()
  await expect(title).toHaveCSS('outline-style', 'dashed')
  await page.keyboard.press('Space')
  await expect(page.locator('#only')).toBeFocused()
  await expect(page.locator('#only')).toHaveAccessibleDescription(/仅改此行/)
  await page.keyboard.press('Enter')
  await expect(page.locator('#value')).toBeFocused()
  await page.locator('#value').fill('Past')
  await page.locator('#targets').getByRole('button', { name: 'May 14, 2027' }).press('Enter')
  await expect(page.locator('#hint')).toContainText('勾选此行')
  await page.getByRole('checkbox', { name: 'May 14, 2027' }).check()
  await expect(page.locator('#count')).toHaveText('2 / 5')
  const xml = await exportSlide(page)
  expect(xml.match(/<p:txBody>/g)).toHaveLength(2)
  expect(xml).toContain('<a:t>Past</a:t>')
  expect(xml).toContain('<a:t>June 9, 2027</a:t>')
})

async function markLine(page, start, end, text) {
  const rect = await page.locator('#preview').boundingBox()
  await page.mouse.move(rect.x + rect.width * 0.05, rect.y + rect.height * start)
  await page.mouse.down()
  await page.mouse.move(rect.x + rect.width * 0.28, rect.y + rect.height * end)
  await page.mouse.up()
  await page.locator('#value').fill(text)
}

const drawDate = (page) => markLine(page, 0.74, 0.81, 'September')

test('only this line names the current slide and preserves edits on other slides', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.locator('#manual').check()
  const buffer = await readFile('examples/future-forms.png')
  await page
    .locator('#file')
    .setInputFiles(['one.png', 'two.png'].map((name) => ({ name, mimeType: 'image/png', buffer })))
  await expect(page.locator('#only')).toHaveText('Slide 1 · only this line')
  await drawDate(page)
  await page.locator('#filmstrip button').last().click()
  await expect(page.locator('#only')).toHaveText('Slide 2 · only this line')
  await drawDate(page)
  await page.locator('#draw').click()
  await markLine(page, 0.84, 0.9, 'Kyoto')
  await expect(page.locator('#count')).toHaveText('2 / 2')
  await page.locator('#locale').click()
  await page.getByRole('button', { name: '第 2 页仅改此行' }).click()
  await expect(page.locator('#count')).toHaveText('1 / 2')
  const files = await exportFiles(page)
  const first = strFromU8(files['ppt/slides/slide1.xml'])
  const second = strFromU8(files['ppt/slides/slide2.xml'])
  expect(first.match(/<p:txBody>/g)).toHaveLength(1)
  expect(first).toContain('<a:t>September</a:t>')
  expect(second.match(/<p:txBody>/g)).toHaveLength(1)
  expect(second).toContain('<a:t>Kyoto</a:t>')
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

test('draw a missed region and export it at mobile width', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 845 })
  await page.locator('#toggle').click()
  await page.locator('#draw').click()
  await drawDate(page)
  const xml = await exportSlide(page)
  expect(xml).toContain('<a:t>September</a:t>')
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(390)
})

test('manual import opens a real PNG ready to draw and exports without OCR', async ({
  page,
  assets,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.getByRole('checkbox', { name: /skip OCR/i }).check()
  await page.locator('#file').setInputFiles('examples/future-forms.png')
  await expect(page.locator('#sample')).toBeHidden()
  await expect(page.locator('#draw')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#lines')).toContainText('OCR skipped')
  await expect(page.locator('#count')).toHaveText('0 / 0')
  await drawDate(page)
  page.once('dialog', (dialog) => dialog.dismiss())
  await page.getByRole('button', { name: 'Scan text' }).click()
  await expect(page.locator('#value')).toHaveValue('September')
  const xml = await exportSlide(page)
  expect(xml).toContain('<a:t>September</a:t>')
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(assets.filter((path) => path.startsWith('/ocr/'))).toEqual([])
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(360)
})

async function makePicture(page, bilingual) {
  return page.evaluate((mixed) => {
    const canvas = document.createElement('canvas')
    canvas.width = 1600
    canvas.height = 900
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    ctx.fillStyle = '#172138'
    ctx.font = 'bold 80px Arial, sans-serif'
    ctx.fillText('Annual report', 120, 270)
    if (mixed) {
      ctx.font = '36px "Microsoft YaHei", "Noto Sans CJK SC", sans-serif'
      ctx.fillText('年度业务增长报告', 120, 450)
    }
    return canvas.toDataURL()
  }, bilingual)
}

async function checkRecognizedSlide(page) {
  // The example already has text. Wait for a line unique to the uploaded file.
  const entry = page.locator('#lines .entry').filter({ hasText: /Annual report/i })
  await expect(entry).toBeVisible({ timeout: 60_000 })
  await expect(page.locator('#busy')).toBeHidden()
  const xml = await exportSlide(page)
  expect(xml).toMatch(/<a:t>Annual report<\/a:t>/i)
  expect(xml).not.toContain('May 14, 2027')
  return xml
}

test('pasted pages can skip OCR and scan one page later with the chosen language', async ({
  page,
  assets,
}) => {
  await page.locator('#locale').click()
  await page.getByRole('checkbox', { name: /跳过 OCR/ }).check()
  const image = await makePicture(page, false)
  await page.evaluate((data) => {
    const clipboardData = new DataTransfer()
    const bytes = Uint8Array.from(atob(data.split(',')[1]), (c) => c.charCodeAt(0))
    for (const name of ['first.png', 'second.png']) {
      clipboardData.items.add(new File([bytes], name, { type: 'image/png' }))
    }
    window.dispatchEvent(new ClipboardEvent('paste', { clipboardData }))
  }, image)
  await expect(page.locator('#pageName')).toHaveText('first.png')
  await page.locator('#filmstrip button').last().click()
  await expect(page.locator('#draw')).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('#lines')).toContainText('已跳过 OCR')
  expect(assets.filter((path) => path.startsWith('/ocr/'))).toEqual([])
  await page.locator('#language').selectOption('eng')
  await page.getByRole('button', { name: '识别本页' }).click()
  await expect(page.locator('#lines')).toContainText(/Annual report/i, { timeout: 60_000 })
  expect(assets).toContain('/ocr/eng.traineddata.gz')
  expect(assets).not.toContain('/ocr/chi_sim.traineddata.gz')
  await expect(page.locator('#scan')).toHaveText('重新识别')
  await page.locator('#filmstrip button').first().click()
  await expect(page.locator('#count')).toHaveText('0 / 0')
  await expect(page.locator('#scan')).toHaveText('识别本页')
})

for (const language of ['eng', 'chi_sim+eng']) {
  test('read and export a PNG using ' + language, async ({ page, assets }) => {
    const mixed = language === 'chi_sim+eng'
    const data = await makePicture(page, mixed)
    await page.locator('#language').selectOption(language)
    await page.locator('#file').setInputFiles({
      name: 'report.png',
      mimeType: 'image/png',
      buffer: Buffer.from(data.split(',')[1], 'base64'),
    })
    const xml = await checkRecognizedSlide(page)
    expect(assets).toContain('/ocr/eng.traineddata.gz')
    expect(assets.includes('/ocr/chi_sim.traineddata.gz')).toBe(mixed)
    // Font rasterization varies across systems. Check that the second line
    // produced editable Han characters as well as loading the language file.
    if (mixed) expect(xml).toMatch(/<a:t>[^<]*\p{Script=Han}/u)
  })
}

test('convert an image-only PowerPoint slide into editable text', async ({ page }) => {
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  const data = await makePicture(page, false)
  deck.addSlide().addImage({ data, x: 0, y: 0, w: '100%', h: '100%' })
  await page.locator('#file').setInputFiles({
    name: 'report.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: await deck.write({ outputType: 'nodebuffer' }),
  })
  await checkRecognizedSlide(page)
})

test('choose the second PDF page, scan it and export only the changed date', async ({
  page,
  assets,
}) => {
  expect(assets.some((path) => path.includes('pdf.worker'))).toBe(false)
  await page.goto('/?demo=pdf&lang=en')
  const picker = page.locator('#picker')
  await expect(picker).toBeVisible()
  await expect(picker.locator('canvas')).toHaveCount(2)
  expect(assets.some((path) => path.startsWith('/ocr/'))).toBe(false)
  await picker.getByRole('button', { name: 'Slide 2', exact: true }).click()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pdf · 2', { timeout: 60_000 })
  expect(assets.some((path) => /pdf\.worker[^/]*\.js$/.test(path))).toBe(true)
  expect(assets).toContain('/ocr/eng.traineddata.gz')
  const date = page.locator('.entry').filter({ hasText: /May 14,? 2027/i })
  await date.locator('button').click()
  await page.locator('#only').click()
  await page.locator('#value').fill('June 9, 2027')
  const xml = await exportSlide(page)
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  expect(xml).toContain('<a:t>June 9, 2027</a:t>')
})

test('PDF picker fits a phone, cancels safely and can skip OCR on a real file', async ({
  page,
  assets,
}) => {
  await page.setViewportSize({ width: 360, height: 800 })
  await page.locator('#value').fill('Unsaved edit')
  page.on('dialog', (d) => d.accept())
  const file = page.locator('#file')
  await file.setInputFiles('examples/workshop.pdf')
  const picker = page.locator('#picker')
  await expect(picker.locator('canvas')).toHaveCount(2)
  expect(await picker.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.locator('#all-pages').click()
  await expect(page.locator('#picked')).toContainText('2 / 2')
  await page.keyboard.press('Escape')
  await expect(picker).toBeHidden()
  await expect(page.locator('#value')).toHaveValue('Unsaved edit')
  await file.setInputFiles('examples/workshop.pdf')
  await picker.getByRole('button', { name: 'Slide 2', exact: true }).click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pdf · 2')
  await expect(page.locator('#sample')).toBeHidden()
  await expect(page.locator('#draw')).toHaveAttribute('aria-pressed', 'true')
  await drawDate(page)
  expect(await exportSlide(page)).toContain('<a:t>September</a:t>')
  expect(assets.some((p) => p.startsWith('/ocr/'))).toBe(false)
})

test('an immediate drop after cancelling the picker survives preview cleanup', async ({ page }) => {
  await page.locator('#file').setInputFiles('examples/workshop.pdf')
  await expect(page.locator('#picker')).toBeVisible()
  await page.evaluate(async () => {
    const pdf = await (await fetch('./examples/workshop.pdf')).blob()
    const dataTransfer = new DataTransfer()
    dataTransfer.items.add(new File([pdf], 'retry.pdf', { type: 'application/pdf' }))
    // close() hides the dialog synchronously, but its close event runs later.
    document.getElementById('cancel-pages').click()
    window.dispatchEvent(new DragEvent('drop', { dataTransfer }))
  })
  await expect(page.locator('#document-name')).toContainText('retry.pdf')
  await expect(page.locator('#picker canvas')).toHaveCount(2)
  await expect(page.locator('#open-pages')).toBeDisabled()
  await page.locator('#cancel-pages').click()
  await expect(page.locator('#value')).toHaveValue('May 14, 2027')
})

test('unsupported PDF input never replaces the previous document', async ({ page }) => {
  await page.locator('#file').setInputFiles({
    name: 'bad.pdf',
    mimeType: 'application/pdf',
    buffer: Buffer.from('not a document'),
  })
  await expect(page.locator('#toast')).toContainText('Cannot open this PDF')
  await expect(page.locator('#busy')).toBeHidden()
  await expect(page.locator('#value')).toHaveValue('May 14, 2027')
})

test('choose a picture slide after the tenth page without importing unsupported pages', async ({
  page,
  assets,
}) => {
  const deck = new PptxGenJS()
  deck.layout = 'LAYOUT_WIDE'
  const data = await makePicture(page, false)
  for (let i = 1; i <= 12; i++) {
    const s = deck.addSlide()
    if (i === 1 || i === 12) s.addText('Keep this slide out of the export')
    else s.addImage({ data, x: 0, y: 0, w: '100%', h: '100%' })
  }
  await page.locator('#file').setInputFiles({
    name: 'training.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: await deck.write({ outputType: 'nodebuffer' }),
  })
  const picker = page.locator('#picker')
  await expect(picker).toBeVisible()
  await expect(page.locator('#preview-error')).toBeVisible()
  await expect(picker.getByRole('button', { name: 'Slide 1', exact: true })).toBeDisabled()
  await page.locator('#range').selectOption('7')
  await picker.getByRole('button', { name: 'Slide 11', exact: true }).click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('training.pptx · 11')
  await expect(page.locator('#draw')).toHaveAttribute('aria-pressed', 'true')
  await drawDate(page)
  expect(await exportSlide(page)).toContain('<a:t>September</a:t>')
  expect(assets.some((p) => p.startsWith('/ocr/'))).toBe(false)
})

test('date demo exports one text box and opens a real slide without discarding unsaved work', async ({
  page,
}) => {
  await page.goto('/?demo=date&lang=en')
  await expect(page.locator('#count')).toHaveText('1 / 5')
  await expect(page.locator('#value')).toHaveValue('June 9, 2027')
  await page.locator('#value').fill('June 15, 2027')
  const xml = await exportSlide(page)
  expect(xml).toContain('June 15, 2027')
  expect(xml.match(/<p:txBody>/g)).toHaveLength(1)
  await expect(page.locator('#summary')).toContainText('1 slide · 1 text box')
  let warnings = 0
  page.on('dialog', async (d) => {
    warnings++
    await d.dismiss()
  })
  const chooser = page.waitForEvent('filechooser')
  await page.locator('#try-own').click()
  await (await chooser).setFiles('examples/future-forms.png')
  await expect(page.locator('#sample')).toBeHidden({ timeout: 60_000 })
  expect(warnings).toBe(0)
  await expect(page.locator('#result')).toBeHidden()
  await page
    .locator('#targets')
    .getByRole('button', { name: /May 14,? 2027/i })
    .click()
  await page.locator('#value').fill('private draft')
  await page.locator('#try-date').click()
  expect(warnings).toBe(1)
  await expect(page.locator('#value')).toHaveValue('private draft')
})

test('share link contains only the public example and locale', async ({ page }) => {
  await page.goto('/?lang=zh&private=secret#file')
  await page.evaluate(() =>
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (value) => {
          window.lastCopy = value
        },
      },
    }),
  )
  await page.locator('#value').fill('private draft')
  await page.locator('#copy').click()
  expect(await page.evaluate(() => window.lastCopy)).toBe(
    'https://zuythu3-sudo.github.io/slidepeel/?demo=date&lang=zh',
  )
})
