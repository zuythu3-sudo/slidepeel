import { test, expect } from '@playwright/test'
import { strFromU8, unzipSync } from 'fflate'

const site = 'https://zuythu3-sudo.github.io/slidepeel/'

for (const [file, lang, locale] of [
  ['zh.html', 'zh', 'zh-CN'],
  ['fix-slide-text.html', 'en', 'en'],
]) {
  test(`${lang} guide shows the actual PPTX background on a phone and opens the single-line editor`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto('/' + file)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)

    for (const [choice, shown] of [
      ['before', '#original-poster'],
      ['background', '#background-poster'],
      ['after', '#office-poster'],
    ]) {
      if (choice !== 'before') await page.locator('label[for="' + choice + '"]').click()
      await expect(page.locator('input[type="radio"]#' + choice)).toBeChecked()
      const poster = page.locator(shown)
      await expect(poster).toBeVisible()
      await expect(page.locator('figure img:visible')).toHaveCount(1)
      await poster.scrollIntoViewIfNeeded()
      await expect.poll(() => poster.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    }

    const practice = page.locator('a[download][href$=".pptx"]').first()
    const output = await request.get(await practice.evaluate((link) => link.href))
    const parts = unzipSync(await output.body())
    const slide = strFromU8(parts['ppt/slides/slide1.xml'])
    expect(slide.match(/<p:txBody>/g)).toHaveLength(1)
    expect(slide).toContain(lang === 'zh' ? '6 月 9 日' : 'June 9, 2027')
    const img = await request.get(await page.locator('#background-poster').evaluate((el) => el.src))
    expect(Buffer.compare(await img.body(), parts['ppt/media/image-1-1.png'])).toBe(0)
    await expect(page.locator('a[href*="demo=pdf"]')).toHaveAttribute(
      'href', './?demo=pdf&mode=single&lang=' + lang,
    )

    const sitemap = await request.get('/sitemap.xml')
    expect(sitemap.ok()).toBe(true)
    expect(await sitemap.text()).toContain(site + file)
    const full = page.locator('a[download][href="./SlidePeel-Full.html"]')
    await expect(full).toBeVisible()
    const offline = await request.head(await full.evaluate((link) => link.href))
    expect(offline.ok()).toBe(true)
    expect(Number(offline.headers()['content-length'])).toBeGreaterThan(10_000_000)

    const start = page.locator('#start')
    // Resolve under the production subdirectory too, where a root-relative link would break.
    const href = await start.getAttribute('href')
    expect(new URL(href, site + file).pathname).toBe('/slidepeel/')
    const origin = new URL(page.url()).origin
    await start.click()
    await expect(page).toHaveURL(
      (url) =>
        url.origin === origin &&
        url.pathname === '/' &&
        url.searchParams.get('mode') === 'single' &&
        url.searchParams.get('lang') === lang,
    )
    await expect(page.locator('#single')).toBeChecked()
    await expect(page.locator('html')).toHaveAttribute('lang', locale)
    await expect(page.locator('#guide')).toHaveAttribute('href', './' + file)
  })
}
