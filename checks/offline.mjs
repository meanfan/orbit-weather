import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const ctx = await browser.newContext({ locale: 'zh-CN', viewport: { width: 1280, height: 900 } })
const page = await ctx.newPage()
const base = process.env.APP_URL || 'http://localhost:4173'
const button = (name) => page.getByRole('button', { name, exact: true })
const errors = []
page.on('pageerror', (e) => errors.push(e.message))
try {
  await page.goto(base)
  await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 20000 })
  await button('切换星球').click()
  await page.getByRole('searchbox').fill('Berlin')
  await page.locator('.place-row').filter({ hasText: '柏林' }).first().click()
  const dataPromise = page.waitForResponse((r) => r.url().includes('/api/weather'))
  await button('查看天气').click()
  const payload = await (await dataPromise).json()
  await page.locator('.meta .earth').waitFor()
  assert.equal(
    +(await page.locator('.temperature span').innerText()),
    Math.round(payload.current.temperature_2m),
  )
  console.log('Geocoding, current conditions & temperature matched for Berlin')
  await ctx.setOffline(true)
  await page.reload()
  await page.locator('.meta .cache').waitFor()
  console.log('Offline reload picked up recent forecast')
  await button('切换星球').click()
  await button('地球').click()
  await button('上海').click()
  await button('查看天气').click()
  await page.locator('.meta .offline').waitFor()
  console.log('Offline new location labelled as an estimate')
  for (const name of ['水星', '金星', '月球', '火星', '木星', '土星', '天王星', '海王星']) {
    await button('切换星球').click()
    await button(name).click()
    await button('查看天气').click()
    await page.waitForFunction(() => document.querySelector('.planet-stage canvas')?.width > 300)
    assert.match(await page.locator('h1').innerText(), new RegExp(name))
    assert.ok(!(await page.locator('body').innerText()).includes('NaN'))
    assert.equal(await page.locator('.hours .hour').count(), 24)
    assert.equal(await page.locator('.day').count(), 7)
  }
  console.log('All eight other globes and forecasts available offline')
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
