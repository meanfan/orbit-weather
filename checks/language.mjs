import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const base = process.env.APP_URL || 'http://localhost:4173'
const errors = []
try {
  for (const width of [320, 1440]) {
    const page = await browser.newPage({
      viewport: { width, height: 900 },
      locale: width === 320 ? 'en-GB' : 'zh-CN',
      serviceWorkers: 'block',
    })
    page.on('pageerror', (e) => errors.push(e.message))
    page.setDefaultTimeout(10000)
    const tap = (name) => page.getByRole('button', { name, exact: true }).click()
    const language = () => page.locator('html').getAttribute('lang')
    const layout = async () => {
      const overflow = await page.evaluate(() =>
        Array.from(
          document.querySelectorAll(
            'header,.overview,.current,.card-head,.pref,.pop-content,.where,.meta,.day>button,.conditions,.briefing,.metric-tip,.day-tip',
          ),
        )
          .filter((x) => x.scrollWidth > x.clientWidth + 2)
          .map((x) => x.className + ' ' + x.scrollWidth + ' > ' + x.clientWidth),
      )
      assert.deepEqual(overflow, [], width + 'px overflow ' + overflow.join(', '))
    }
    const cityQueries = []
    await page.route('**/api/cities?*', (route) => {
      cityQueries.push(new URL(route.request().url()).searchParams.get('language'))
      return route.fulfill({ json: { results: [{ name: 'Berlin', latitude: 52.52, longitude: 13.405 }] } })
    })
    await page.route('**/api/weather?*', (r) => r.abort())
    await page.route('https://api.open-meteo.com/**', (r) => r.abort())
    await page.goto(base)
    await page.locator('h1').waitFor()
    if (width === 1440) {
      assert.equal(await language(), 'zh-CN')
      await tap('收藏地点')
      await tap('收藏')
      await tap('关闭')
      await tap('设置')
      await tap('English')
      await tap('Close')
    }
    assert.equal(await language(), 'en')
    assert.match(await page.title(), /Orbit Weather · Mars · Valles Marineris/)
    await tap('Settings')
    await layout()
    await tap('°F')
    await page.getByRole('switch', { name: 'Survival tips' }).click()
    await tap('Close')
    await page.reload()
    await page.getByText('24-hour forecast', { exact: true }).waitFor()
    assert.match(await page.locator('.briefing small').innerText(), /Planetary colonization/)
    assert.equal(await language(), 'en')
    await layout()
    await tap('Favorites')
    if (width === 1440) assert.match(await page.locator('.fav-list').innerText(), /Valles Marineris/)
    await tap('Close')
    await tap('Switch planet')
    await page.getByRole('searchbox').fill('olympus')
    await page.locator('.place-row').filter({ hasText: 'Olympus Mons' }).first().click()
    await tap('View weather')
    assert.match(await page.locator('.where').innerText(), /Olympus Mons/)
    await page.locator('.hour').nth(2).click()
    await tap('Back to now')
    await tap('Switch planet')
    await page.getByRole('searchbox').fill('Berlin')
    await page.locator('.place-row').filter({ hasText: 'Berlin' }).first().click()
    assert.equal(cityQueries.at(-1), 'en')
    await page.getByLabel('Latitude').fill('91')
    await page.getByText(/Latitude must be within/).waitFor()
    await page.getByLabel('Latitude').fill('55.75')
    await page.getByLabel('Longitude').fill('37.61')
    await tap('View weather')
    await page.locator('.meta .offline').waitFor()
    await page.locator('.day button').first().click()
    assert.match(await page.locator('.day-detail').innerText(), /Peak wind/)
    await layout()
    await tap('Data and sources')
    assert.doesNotMatch(await page.locator('body').innerText(), /\p{Script=Han}/u)
    const license = readFileSync(new URL('../LICENSE', import.meta.url), 'utf8').replaceAll('\r\n', '\n')
    await page.getByText(license.split('\n', 1)[0], { exact: true }).click()
    assert.equal(await page.locator('.licenses pre:visible').textContent(), license)
    await page.getByText('Third-party notices', { exact: true }).click()
    await page.getByText('React', { exact: true }).click()
    assert.match(
      await page.locator('.licenses details details pre:visible').textContent(),
      /React|Meta|Facebook/,
    )
    await tap('Close')
    await tap('Settings')
    await tap('中文')
    await tap('关闭')
    assert.match(await page.title(), /星际天气 · 地球 · 莫斯科/)
    assert.match(await page.locator('.briefing small').innerText(), /星球殖民/)
    await page.reload()
    await page.locator('h1').waitFor()
    assert.equal(await language(), 'zh-CN')
    await tap('设置')
    await page.getByRole('group', { name: '语言' }).getByRole('button', { name: '自动' }).click()
    assert.equal(await language(), width === 320 ? 'en' : 'zh-CN')
    await page.close()
    console.log('Language, layout, search and saved state OK at ' + width + 'px')
  }
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
