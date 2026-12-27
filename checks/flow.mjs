import { chromium } from 'playwright-core'
import { strict as assert } from 'node:assert'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const errors = []
const base = process.env.APP_URL || 'http://localhost:4173'
async function sample(mobile) {
  const p = await browser.newPage({
    locale: 'zh-CN',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 860 },
    hasTouch: mobile,
    isMobile: mobile,
  })
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (m) => m.type() === 'error' && console.log(m.text()))
  p.on('requestfailed', (r) => console.log(r.url().slice(0, 65), r.failure()))
  p.on('response', (r) => r.url().includes('meteo') && console.log('weather', r.status()))
  p.setDefaultTimeout(5000)
  const snap = async (f) => {
    if (!process.env.SNAPSHOTS) return
    await p.waitForTimeout(500)
    await p.screenshot({ path: 'design/' + f + (mobile ? 'sm' : '') + '.png' })
  }
  const button = (name) => p.getByRole('button', { name, exact: true })
  const press = async (name) => button(name).click()
  await p.goto(base)
  await p.waitForSelector('canvas')
  await snap('base')
  await press('切换星球')
  await snap('selector')
  await press('地球')
  await snap('map')
  await press('上海')
  await press('查看天气')
  await p.locator('.meta i:not(.loading)').waitFor({ timeout: 14000 })
  console.log('Earth forecast', await p.locator('.overview').innerText())
  await snap('earth')
  await press('放大选择位置')
  await p.getByRole('searchbox').fill('武汉')
  await p.locator('.place-row').first().click()
  await press('查看天气')
  await p.locator('.meta i:not(.loading)').waitFor({ timeout: 14000 })
  assert.match(await p.locator('.where').innerText(), /武汉/)
  await press('收藏地点')
  await press('收藏')
  await press('关闭')
  await press('设置')
  await press('°F')
  await press('km/h')
  await press('关闭')
  await p.reload()
  await p.waitForSelector('canvas')
  assert.match(await p.locator('.where').innerText(), /武汉/)
  assert.match(await p.locator('.metric').first().innerText(), /km\/h/)
  await press('切换星球')
  await press('土星')
  await snap('saturn-map')
  await press('查看天气')
  await snap('saturn')
  await press('风速')
  await press('向后查看预报')
  await p.waitForTimeout(650)
  assert.ok(await p.locator('.scroller').evaluate((t) => t.scrollLeft > 50))
  await press('切换星球')
  await press('火星')
  await press('放大')
  const cvs = p.locator('dialog canvas')
  const box = await cvs.boundingBox()
  const x = box.x + box.width * 0.5,
    y = box.y + box.height * 0.5
  await p.mouse.move(x, y)
  await p.mouse.down()
  await p.mouse.move(x + 67, y + 46, { steps: 8 })
  await p.mouse.up()
  if (mobile) await p.touchscreen.tap(x, y)
  else await p.mouse.click(x, y)
  const lat = await p.getByLabel('纬度').inputValue()
  const lon = await p.getByLabel('经度').inputValue()
  console.log('after rotation', lat, lon)
  assert.ok(+lon < -59.2 && +lat > -13.9)
  await p.getByLabel('纬度').fill('35.3')
  await p.getByLabel('经度').fill('75.13')
  await press('查看天气')
  assert.match(await p.locator('.coords').innerText(), /35.30°N.*75.13°E/)
  const before = await p.locator('.coords').innerText()
  await p.locator('.planet-stage canvas').click({ position: { x: 122, y: 125 } })
  assert.notEqual(await p.locator('.coords').innerText(), before)
  await press('收藏地点')
  await p.locator('.place-row').first().click()
  assert.match(await p.locator('.where').innerText(), /武汉/)
  await p.close()
}
try {
  await sample(false)
  await sample(true)
  assert.deepEqual(errors, [])
} finally {
  console.log('page errors', errors)
  await browser.close()
}
