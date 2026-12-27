import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || '/usr/bin/chromium',
  args: ['--no-sandbox'],
})
const errors = []
const base = process.env.APP_URL || 'http://localhost:4173'
const arr = Array.from({ length: 168 }, (_, i) =>
  new Date(Date.UTC(2026, 2, 20, i)).toISOString().slice(0, 16),
)
const repeat = (n) => arr.map(() => n)
const data = {
  utc_offset_seconds: 28800,
  current: {
    time: arr[11],
    temperature_2m: 7,
    weather_code: 61,
    is_day: 1,
    wind_speed_10m: 7,
    wind_direction_10m: 50,
    surface_pressure: 1002,
    relative_humidity_2m: 77,
  },
  hourly: {
    time: arr,
    temperature_2m: arr.map((_, i) => (i === 12 ? -3 : 9)),
    wind_speed_10m: repeat(3),
    wind_direction_10m: repeat(80),
    relative_humidity_2m: repeat(92),
    surface_pressure: repeat(1010),
    is_day: arr.map((_, i) => +(i % 24 >= 6 && i % 24 < 18)),
    weather_code: arr.map((_, i) => (i === 12 ? 71 : i === 13 ? 95 : i === 14 ? 33 : 0)),
  },
  daily: {
    time: arr.filter((_, i) => i % 24 === 0).map((x) => x.slice(0, 10)),
    temperature_2m_min: [-4, ...Array(6).fill(6)],
    temperature_2m_max: [11, ...Array(6).fill(16)],
    wind_speed_10m_max: Array(7).fill(8),
    weather_code: [61, 71, 95, 3, 45, 2, 0],
  },
}
async function scene(mobile) {
  const page = await browser.newPage({
    locale: 'zh-CN',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 845 },
    hasTouch: mobile,
    isMobile: mobile,
    serviceWorkers: 'block',
  })
  page.on('pageerror', (err) => errors.push(err.message))
  page.setDefaultTimeout(12000)
  await page.route('**/api/weather?*', (r) => r.fulfill({ json: data }))
  const button = (name) => page.getByRole('button', { name, exact: true })
  const click = (name) => button(name).click()
  const snap = async (name) => {
    if (!process.env.SNAPSHOTS) return
    await page.waitForTimeout(850)
    await page.mouse.move(0, 0)
    await page.screenshot({
      fullPage: false,
      path: 'design/' + name + (mobile ? '-phone' : '-desktop') + '.png',
    })
  }
  const sphere = page.locator('.planet-stage canvas')
  await page.clock.setFixedTime(new Date('2026-03-20T03:05:00Z'))
  await page.goto(base)
  await page.waitForFunction(() => document.querySelector('.planet-stage canvas')?.width > 300)
  await snap('mars')
  const background = page.locator('.weather-world canvas')
  assert.equal(await background.count(), 1)
  assert.equal(await page.locator('.forecast .weather-world').count(), 0)
  async function checkBackground(sky) {
    await page.locator('.weather-world.' + sky).waitFor()
    await page.evaluate(() => scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(260)
    const rect = await background.boundingBox()
    assert.deepEqual(
      rect,
      { x: 0, y: 0, ...page.viewportSize() },
      'Weather must cover the viewport at the footer',
    )
    const frame = () => background.evaluate((c) => c.toDataURL())
    const first = await frame()
    await page.waitForTimeout(240)
    assert.ok((await frame()) !== first, sky + ' should animate behind the list')
    await snap(sky + '-list')
    await page.evaluate(() => scrollTo(0, 0))
  }
  const coords = await page.locator('.coords').innerText()
  const surface = () => sphere.evaluate((el) => el.toDataURL('image/jpeg', 0.3))
  const before = await surface()
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
  await page.locator('.scroller').evaluate((t) => (t.scrollLeft = t.scrollWidth))
  await page.waitForTimeout(300)
  assert.ok((await surface()) === before, 'scroll must not change lighting')
  await page.evaluate(() => window.scrollTo(0, 0))
  await click('查看晨昏线')
  await page.waitForTimeout(800)
  assert.ok((await surface()) !== before)
  assert.equal(await page.locator('.coords').innerText(), coords)
  await click('回到选中位置')
  await page.waitForTimeout(800)
  assert.ok((await surface()) === before, 'centering should restore identical sunlight')
  await click('切换星球')
  await click('地球')
  await click('查看天气')
  await page.locator('.weather-world.earth.rain').waitFor()
  assert.deepEqual(await page.locator('.day').evaluateAll((rows) => rows.map((r) => r.dataset.weather)), [
    'rain',
    'snow',
    'storm',
    'cloud',
    'fog',
    'partly',
    'sun',
  ])
  await snap('rain')
  await checkBackground('rain')
  const select = (i) => page.locator('.hour').nth(i).click()
  await select(1)
  await page.locator('.weather-world.snow').waitFor()
  assert.equal(await page.locator('.temperature span').innerText(), '-3')
  assert.equal(await page.locator('.curve i.selected').count(), 1)
  assert.match(await page.locator('.metrics').innerText(), /1010/)
  assert.match(await page.locator('.metrics').innerText(), /92/)
  await snap('snow')
  await checkBackground('snow')
  await select(2)
  await page.locator('.weather-world.storm').waitFor()
  await snap('storm')
  await select(3)
  await checkBackground('sandstorm')
  assert.equal(await page.locator('.sand-plumes i').count(), 3)
  await select(4)
  await page.locator('.weather-world.sun.sunlit').waitFor()
  await snap('sun')
  await select(13)
  await page.locator('.weather-world.night').waitFor()
  assert.match(await page.locator('.meta').innerText(), /明天 00:00/)
  assert.match(await page.locator('.conditions p').innerText(), /16°/)
  await snap('night')
  await click('回到现在')
  await page.locator('.weather-world.rain').waitFor()
  await page.evaluate(() => {
    const css = document.documentElement.style
    css.setProperty('--safe-area-inset-top', '54px')
    css.setProperty('--safe-area-inset-bottom', '25px')
    css.setProperty('--safe-area-inset-left', '22px')
  })
  await page.evaluate(() => scrollTo(0, 0))
  assert.ok((await page.locator('header').boundingBox()).y >= 54)
  assert.equal((await background.boundingBox()).y, 0)
  await click('切换星球')
  await click('地球')
  const box = await page.locator('.pop-frame').boundingBox()
  assert.ok(box.y >= 54 && box.x >= 22 && box.y + box.height <= page.viewportSize().height - 25)
  await click('关闭')
  await click('设置')
  await click('静态')
  await click('关闭')
  await page.reload()
  await page.locator('.app.still .weather-world').waitFor()
  assert.equal(
    await page
      .locator('.weather-world .vapour div')
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
    'none',
  )
  await click('设置')
  await click('跟随系统')
  await click('关闭')
  await page.emulateMedia({ reducedMotion: 'reduce' })
  await page.locator('.app.still').waitFor()
  assert.equal(await page.evaluate(() => document.body.scrollWidth <= innerWidth), true)
  await page.close()
  console.log(
    mobile ? 'mobile' : 'desktop',
    'solar illumination, hourly effects, midnight, reset and reduced motion passed',
  )
}
try {
  await scene(false)
  await scene(true)
  assert.deepEqual(errors, [])
} finally {
  await browser.close()
}
