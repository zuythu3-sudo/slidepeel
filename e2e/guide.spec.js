import { test, expect } from '@playwright/test'

const site = 'https://zuythu3-sudo.github.io/slidepeel/'

for (const [file, lang, locale] of [
  ['zh.html', 'zh', 'zh-CN'],
  ['fix-slide-text.html', 'en', 'en'],
]) {
  test(`${lang} guide compares both posters on a phone and opens the single-line editor`, async ({
    page,
    request,
  }) => {
    await page.setViewportSize({ width: 360, height: 780 })
    await page.goto('/' + file)
    await expect(page.locator('html')).toHaveAttribute('lang', locale)

    for (const [choice, shown, hidden] of [
      ['before', '#original-poster', '#office-poster'],
      ['after', '#office-poster', '#original-poster'],
    ]) {
      if (choice === 'after') await page.locator('label[for="after"]').click()
      await expect(page.locator('input[type="radio"]#' + choice)).toBeChecked()
      const poster = page.locator(shown)
      await expect(poster).toBeVisible()
      await expect(page.locator(hidden)).toBeHidden()
      await poster.scrollIntoViewIfNeeded()
      await expect.poll(() => poster.evaluate((img) => img.naturalWidth)).toBeGreaterThan(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
    }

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
