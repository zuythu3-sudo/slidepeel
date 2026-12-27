import { readFile } from 'node:fs/promises'
import { test, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'

const poster = 'examples/future-forms.png'
const date = /May 14,? 2027/i
const single = '/?mode=single&lang=en'

async function choose(page, button, file) {
  const pending = page.waitForEvent('filechooser')
  await page.locator(button).click()
  await (await pending).setFiles(file)
}

async function download(page, button) {
  const pending = page.waitForEvent('download')
  await page.locator(button).click()
  return readFile(await (await pending).path())
}

async function expectUnchangedPage(page) {
  await expect(page.locator('#count')).toHaveText(/^0 \/ [1-9]\d*$/, { timeout: 60_000 })
  await expect(page.locator('#lines :checked')).toHaveCount(0)
}

test('try your own file keeps all pixels outside the chosen date and exports one text box', async ({
  page,
}) => {
  await page.goto('/?demo=date&lang=en')
  await download(page, '#export')
  await choose(page, '#try-own', poster)
  await expectUnchangedPage(page)
  const targets = page.locator('#targets')
  await targets.getByRole('button', { name: date }).click()
  await expect(page.locator('#value')).toBeFocused()
  await expect(page.locator('#value')).toHaveValue(date)
  await page.locator('#value').fill('July 5')

  // A second click previews a different line without replacing the first edit.
  await targets.getByRole('button', { name: /Oslo/i }).click()
  await expect(page.locator('#value')).toBeDisabled()
  await expect(page.locator('#count')).toHaveText(/^1 \/ \d+$/)
  const deck = unzipSync(await download(page, '#export'))
  const slide = strFromU8(deck['ppt/slides/slide1.xml'])
  expect(slide.match(/<p:txBody>/g)).toHaveLength(1)
  expect(slide).toContain('<a:t>July 5</a:t>')

  const png = await download(page, '#png')
  const diff = await page.evaluate(async (data) => {
    async function pixels(src) {
      const img = new Image()
      img.src = src
      await img.decode()
      if (img.width !== 1600 || img.height !== 900) throw new Error('Unexpected poster dimensions')
      const canvas = document.createElement('canvas')
      canvas.width = img.width
      canvas.height = img.height
      const ctx = canvas.getContext('2d')
      ctx.drawImage(img, 0, 0)
      return new Uint32Array(ctx.getImageData(0, 0, img.width, img.height).data.buffer)
    }
    const before = await pixels('./examples/future-forms.png')
    const after = await pixels('data:image/png;base64,' + data)
    let inside = 0
    let outside = 0
    for (let i = 0; i < before.length; i++) {
      if (before[i] === after[i]) continue
      const x = i % 1600
      const y = Math.floor(i / 1600)
      // The date is between the horizontal rule and the city on this poster.
      if (x >= 55 && x < 570 && y >= 636 && y < 740) inside++
      else outside++
    }
    return { inside, outside }
  }, png.toString('base64'))
  expect(diff.inside).toBeGreaterThan(100)
  expect(diff.outside).toBe(0)
})

test('cancelling the sample follow-up leaves ordinary imports in full OCR mode', async ({ page }) => {
  await page.goto('/?demo=date&lang=en')
  await download(page, '#export')
  await choose(page, '#try-own', 'examples/workshop.pdf')
  await page.locator('#cancel-pages').click()
  await expect(page.locator('#value')).toHaveValue('June 9, 2027')
  await choose(page, '#open', poster)
  await expect(page.locator('#sample')).toBeHidden({ timeout: 60_000 })
  const lines = await page.locator('#lines .entry').count()
  expect(lines).toBeGreaterThan(1)
  await expect(page.locator('#count')).toHaveText(lines + ' / ' + lines)
})

test('re-scanning the example follows the current line selection setting', async ({ page }) => {
  await page.goto(single)
  await page.locator('#scan').click()
  await expectUnchangedPage(page)

  await page.locator('#single').uncheck()
  await page.locator('#scan').click()
  await expect(page.locator('#busy')).toBeHidden({ timeout: 60_000 })
  const lines = await page.locator('#lines .entry').count()
  expect(lines).toBeGreaterThan(1)
  await expect(page.locator('#lines :checked')).toHaveCount(lines)
})

test('skipping OCR on a personal PDF keeps single-line mode for a later scan', async ({ page }) => {
  await page.goto('/?demo=date&lang=en')
  await download(page, '#export')
  await choose(page, '#try-own', 'examples/workshop.pdf')
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pdf · 2')
  await expect(page.locator('#count')).toHaveText('0 / 0')
  await expect(page.locator('#single')).toBeChecked()
  await page.locator('#scan').click()
  await expectUnchangedPage(page)
  await page.locator('#lines .entry button').filter({ hasText: date }).click()
  await expect(page.locator('#value')).toBeFocused()
  await expect(page.locator('#count')).toHaveText(/^1 \/ \d+$/)
})

test('single mode lets the user start on page two and leave page one intact', async ({ page }) => {
  await page.goto(single)
  await expect(page.locator('#count')).toHaveText('1 / 5')
  await choose(page, '#open', 'examples/workshop.pdf')
  await page.locator('#all-pages').click()
  await page.locator('#open-pages').click()
  await expectUnchangedPage(page)
  await page.locator('#filmstrip button').nth(1).click()
  await expectUnchangedPage(page)
  await page.locator('#lines .entry button').filter({ hasText: date }).click()
  await expect(page.locator('#value')).toBeFocused()
  await page.locator('#value').fill('July 12')
  await page.locator('#filmstrip button').first().click()
  await expectUnchangedPage(page)
  const deck = unzipSync(await download(page, '#export'))
  const first = strFromU8(deck['ppt/slides/slide1.xml'])
  const second = strFromU8(deck['ppt/slides/slide2.xml'])
  expect(first).toContain('<p:pic>')
  expect(first).not.toContain('<p:txBody>')
  expect(second.match(/<p:txBody>/g)).toHaveLength(1)
  expect(second).toContain('<a:t>July 12</a:t>')
})

test('a shared two-page PDF exercise keeps single-line mode without sharing edits', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: async (link) => {
          window.shared = link
        },
      },
    })
  })
  await page.goto('/?demo=pdf&mode=single&lang=zh&private=secret#personal')
  await expect(page.locator('#picker-note')).toContainText('导出只包含选中的页面')
  await page.locator('#thumbnails button[value="2"]').click()
  await page.locator('#manual-pages').check()
  await page.locator('#open-pages').click()
  await expect(page.locator('#pageName')).toHaveText('workshop.pdf · 2')
  await page.locator('#copy').click()
  const shared = await page.evaluate(() => window.shared)
  expect(shared).toBe('https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&mode=single&lang=zh')

  // Follow the exact public query against the local build as a new recipient.
  await page.goto('/' + new URL(shared).search)
  await page.locator('#all-pages').click()
  await page.locator('#open-pages').click()
  await expectUnchangedPage(page)
  await page.locator('#filmstrip button').nth(1).click()
  await page.locator('#lines .entry button').filter({ hasText: date }).click()
  await page.locator('#value').fill('6 月 15 日')
  const deck = unzipSync(await download(page, '#export'))
  expect(strFromU8(deck['ppt/slides/slide1.xml'])).not.toContain('<p:txBody>')
  const second = strFromU8(deck['ppt/slides/slide2.xml'])
  expect(second.match(/<p:txBody>/g)).toHaveLength(1)
  expect(second).toContain('<a:t>6 月 15 日</a:t>')
  await page.locator('#single').uncheck()
  await page.locator('#copy').click()
  expect(await page.evaluate(() => window.shared)).toBe(
    'https://zuythu3-sudo.github.io/slidepeel/?demo=pdf&lang=zh',
  )
})

for (const method of ['drop', 'paste']) {
  test('single mode preserves the original lines on ' + method, async ({ page }) => {
    await page.goto(single)
    await page.evaluate(async (method) => {
      const image = await (await fetch('./examples/future-forms.png')).blob()
      const transfer = new DataTransfer()
      transfer.items.add(new File([image], 'my-poster.png', { type: 'image/png' }))
      window.dispatchEvent(
        method === 'drop'
          ? new DragEvent('drop', { dataTransfer: transfer })
          : new ClipboardEvent('paste', { clipboardData: transfer }),
      )
    }, method)
    await expectUnchangedPage(page)
    await expect(page.locator('#pageName')).toHaveText('my-poster.png')
    await expect(page.locator('#targets').getByRole('button', { name: date })).toBeVisible()
  })
}
