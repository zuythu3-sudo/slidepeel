import { test, expect } from '@playwright/test'
import { readFile } from 'node:fs/promises'
import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
const example = 'examples/relay.pptx'
const sheet = 'xl/worksheets/sheet1.xml'
const xml = (files, key) => strFromU8(files[key])
test('demo opens the installable monthly editor and the portable copy stays standalone', async ({
  page,
}) => {
  await page.goto('/watch.html?lang=zh')
  await page.click('#try')
  await expect(page).toHaveURL(/\/monthly\/\?demo=targets&lang=zh$/)
  await expect(page.locator('#crossings')).toContainText('460')
  const client = await page.context().newCDPSession(page)
  const { data, errors, url } = await client.send('Page.getAppManifest')
  expect(errors).toEqual([])
  const manifest = JSON.parse(data)
  expect(new URL(manifest.start_url, url).href).toBe(new URL('./', page.url()).href)
  expect(manifest.display).toBe('standalone')
  for (const icon of manifest.icons) {
    const image = await page.request.get(new URL(icon.src, url).href)
    expect(image.ok()).toBe(true)
    const bytes = await image.body()
    expect(`${bytes.readUInt32BE(16)}x${bytes.readUInt32BE(20)}`).toBe(icon.sizes)
  }
  await page.goto('/relay.html')
  await expect(page.locator('link[rel=manifest]')).toHaveCount(0)
})
async function download(page, selector) {
  const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)])
  return readFile(await file.path())
}
test('three changes across two metrics reach PowerPoint, protected parts stay identical', async ({
  page,
}) => {
  await page.goto('/relay.html?lang=zh')
  await page.context().setOffline(true)
  const files = unzipSync(await readFile('examples/monthly.pptx'))
  const book = Object.keys(files).find((k) => k.endsWith('.xlsx'))
  expect((await download(page, '#extract')).equals(Buffer.from(files[book]))).toBe(true)
  await page.click('#try')
  await expect(page.locator('#amount')).toHaveValue('5260')
  await expect(page.locator('#changes input:checked')).toHaveCount(3)
  await expect(page.locator('.gapItem b')).toHaveText([
    '低于目标 350 → 高于目标 380',
    '低于目标 260 → 高于目标 460',
  ])
  await expect(page.locator('.revised')).toHaveText(['3,180', '4,800'])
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
  for (const [n, text] of [
    [3180, '3,180'],
    [4800, '4,800'],
  ]) {
    expect(xml(out, table)).toContain(text)
    expect(xml(out, chart)).toContain('>' + n + '<')
    expect(xml(unzipSync(out[book]), sheet)).toContain('>' + n + '<')
  }
  await page.locator('#changes input').last().click()
  await expect(page.locator('#crossings')).toContainText('高于目标 1,160')
  const partial = unzipSync(await download(page, '#save'))
  expect(xml(partial, chart)).toContain('>4100<')
  expect(xml(partial, table)).toContain('4,100')
  expect(xml(partial, chart)).toContain('>3180<')
  await page.click('#include')
  await page.click('#include')
  await expect(page.locator('#save')).toBeDisabled()
  await page.click('#reset')
  await expect(page.locator('#crossings')).toBeHidden()
  await expect(page.locator('#follow')).toBeHidden()
  await expect(page.locator('.kpi b')).toHaveText('3,840')
  await page.setViewportSize({ width: 375, height: 850 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})
test('the shared target example opens on the revised result and resets cleanly', async ({
  page,
}) => {
  await page.goto('/relay.html?demo=targets&lang=en')
  await expect(page.locator('#crossings')).toContainText('260 below → 460 above')
  await page.click('#try')
  await expect(page.locator('#crossings')).toBeHidden()
  await page.click('#try')
  await expect(page.locator('#crossings')).toContainText('260 below → 460 above')
  await page.setInputFiles('#file', 'examples/monthly.pptx')
  await expect(page.locator('.hero h1')).toContainText('Update your monthly slides')
  await expect(page.locator('#crossings')).toBeHidden()
})
test('a target crossing follows live edits in a user deck on mobile', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 810 })
  await page.goto('/relay.html?lang=en')
  await page.setInputFiles('#file', 'examples/monthly.pptx')
  await page.selectOption('#point', '5')
  await page.fill('#amount', '4100')
  await expect(page.locator('#crossings')).toContainText('260 below → On target')
  await page.fill('#amount', '4099')
  await expect(page.locator('#crossings')).toBeHidden()
  await page.fill('#amount', '4200')
  await expect(page.locator('#crossings')).toContainText('260 below → 100 above')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await page.click('#include')
  await expect(page.locator('#crossings')).toBeHidden()
})
test('PowerPoint sections do not add slides or disappear on export', async ({ page }) => {
  const files = unzipSync(await readFile('examples/monthly.pptx'))
  const key = 'ppt/presentation.xml'
  const sections = `<p:extLst><p:ext uri="{521415D9-36F7-43E2-AB2F-B90AF26B5E84}">
    <p14:sectionLst xmlns:p14="http://schemas.microsoft.com/office/powerpoint/2010/main">
      <p14:section name="Monthly" id="{A933D25A-6004-40BA-B57C-656F7B2849CC}">
        <p14:sldIdLst><p14:sldId id="256"/><p14:sldId id="257"/>
          <p14:sldId id="258"/><p14:sldId id="259"/></p14:sldIdLst>
      </p14:section>
    </p14:sectionLst>
  </p:ext></p:extLst>`
  files[key] = strToU8(xml(files, key).replace('</p:presentation>', sections + '</p:presentation>'))
  await page.goto('/relay.html?lang=en')
  await page.setInputFiles('#file', {
    name: 'sections.pptx',
    mimeType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    buffer: Buffer.from(zipSync(files)),
  })
  await expect(page.locator('#source')).toContainText('sections.pptx / 4 slides')
  await page.fill('#amount', '5260')
  const updated = unzipSync(await download(page, '#save'))
  expect(xml(updated, key)).toEqual(xml(files, key))
  expect(xml(updated, 'ppt/charts/chart1.xml')).toContain('>5260<')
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

test('manual changes persist, conflicting text assignments block export', async ({ page }) => {
  await page.goto('/relay.html?lang=en')
  const files = unzipSync(await readFile(example))
  const bookKey = Object.keys(files).find((k) => k.endsWith('.xlsx'))
  const book = unzipSync(files[bookKey])
  const chart = 'ppt/charts/chart1.xml'
  book[sheet] = strToU8(xml(book, sheet).replace('>2450<', '>3840<'))
  files[bookKey] = zipSync(book)
  files[chart] = strToU8(xml(files, chart).replace('>2450<', '>3840<'))
  await page.setInputFiles('#file', {
    name: 'same.pptx',
    mimeType: 'application/octet-stream',
    buffer: Buffer.from(zipSync(files)),
  })
  await expect(page.locator('#point option')).toHaveCount(6)
  await page.fill('#amount', '150')
  await page.locator('#others input').first().click()
  await page.selectOption('#point', '4')
  await page.fill('#amount', '270')
  await page.locator('#others input').first().click()
  await expect(page.locator('#changes .clash')).toHaveCount(2)
  await expect(page.locator('#save')).toBeDisabled()
  await page.locator('#pages input').click()
  await page.locator('#changes button').first().click()
  await expect(page.locator('#amount')).toHaveValue('150')
  const out = unzipSync(await download(page, '#save'))
  expect(xml(out, 'ppt/slides/slide1.xml')).toContain('>150<')
  expect(xml(out, chart)).toContain('>270<')
  expect(xml(out, chart)).toContain('>150<')
})

test('store exercise catches a stale breakdown even when both totals agree', async ({ page }) => {
  await page.goto('/relay.html?demo=stores&lang=zh')
  await expect(page.locator('#sales')).toHaveText('$100,000')
  await expect(page.locator('#leader')).toHaveText('North')
  await page.click('#try')
  await expect(page.locator('#leader')).toHaveText('East')
  await expect(page.locator('#sales')).toHaveText('$100,000')
  await page.locator('#changes input').last().click()
  await expect(page.locator('#sales')).toHaveText('$94,000')
  await page.locator('#changes input').last().click()
  await page.locator('#pages input').click()
  await expect(page.locator('#verdict')).toContainText('未同步')
  await page.locator('#others input').click()
  await expect(page.locator('#verdict')).toContainText('排名已变')
  const files = unzipSync(await download(page, '#save'))
  const book = Object.keys(files).find((k) => k.endsWith('.xlsx'))
  for (const n of [29000, 45000, 26000]) {
    expect(xml(files, 'ppt/slides/slide1.xml')).toContain(n.toLocaleString('en-US'))
    expect(xml(files, 'ppt/charts/chart1.xml')).toContain('>' + n + '<')
    expect(xml(unzipSync(files[book]), sheet)).toContain('>' + n + '<')
  }
  await page.setViewportSize({ width: 375, height: 770 })
  expect(await page.evaluate(() => document.body.scrollWidth)).toBe(375)
  await page.click('#lang')
  await expect(page.locator('#leader')).toHaveText('North')
  await expect(page.locator('#verdict')).toHaveText('Original report')
  await page.setInputFiles('#file', example)
  await expect(page.locator('#review')).toBeHidden()
})
