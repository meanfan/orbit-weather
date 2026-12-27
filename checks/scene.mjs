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
    apparent_temperature: 2,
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
    apparent_temperature: arr.map((_, i) => (i === 15 ? 39 : i === 12 ? -13 : 18)),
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
// Compare the middle of three subpixel steps with its neighbors. Nearest
// sampling produces large flashes even under a slow, constant-speed drag.
async function checkDrag(page) {
  const globe = page.locator('.map-stage canvas')
  await page.waitForFunction(() => document.querySelector('.map-stage canvas')?.width > 300)
  await globe.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  )
  const box = await globe.boundingBox()
  const x = box.x + box.width / 2,
    y = box.y + box.height / 2
  const width = await globe.evaluate((el) => el.width)
  await page.mouse.move(x, y)
  await page.mouse.down()
  const { change, flicker, movingSize, gpu } = await globe.evaluate(
    async (el, { x, y }) => {
      const probe = document.createElement('canvas')
      const size = (probe.width = probe.height = Math.round(el.getBoundingClientRect().width))
      const ctx = probe.getContext('2d', { willReadFrequently: true })
      ctx.imageSmoothingQuality = 'high'
      async function frame(offset) {
        el.dispatchEvent(
          new PointerEvent('pointermove', {
            pointerId: 1,
            clientX: x + offset,
            clientY: y,
            buttons: 1,
            bubbles: true,
          }),
        )
        await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
        ctx.clearRect(0, 0, size, size)
        ctx.drawImage(el, 0, 0, size, size)
        return ctx.getImageData(0, 0, size, size).data
      }
      const a = await frame(30),
        b = await frame(30.2),
        c = await frame(30.4)
      let change = 0,
        flicker = 0,
        count = 0
      for (let i = 1; i < c.length; i += 4) {
        if (c[i + 2] < 255) continue
        change += Math.abs(a[i] - c[i])
        flicker += Math.abs((a[i] + c[i]) / 2 - b[i])
        count++
      }
      return {
        change: change / count,
        flicker: flicker / count,
        movingSize: el.width,
        gpu: !!el.getContext('webgl2'),
      }
    },
    { x, y },
  )
  await page.mouse.up()
  assert.ok(change > 0.05, 'drag must actually rotate the globe')
  assert.ok(flicker < 0.8, 'excessive subpixel shimmer: ' + flicker)
  if (gpu) assert.equal(movingSize, width, 'hardware rendering should maintain full resolution')
  console.log(gpu ? 'WebGL2' : 'Canvas', 'drag, mean brightness fluctuation', flicker.toFixed(3))
}

async function checkFirstScene(page) {
  const terrain = Promise.withResolvers()
  const hold = async (route) => {
    await terrain.promise
    await route.continue()
  }
  await page.route('**/maps/horizon.webp', hold)
  try {
    await page.goto(base, { waitUntil: 'domcontentloaded' })
    await page.locator('.weather-world .ground').waitFor()
    const early = await page.locator('.weather-world').evaluate((world) => {
      const canvas = world.querySelector('canvas')
      return {
        opacity: getComputedStyle(world).opacity,
        sized: canvas.width === canvas.clientWidth && canvas.height === canvas.clientHeight,
      }
    })
    assert.deepEqual(early, { opacity: '0', sized: true }, 'do not show clouds before the horizon')
  } finally {
    terrain.resolve()
  }
  await page.waitForFunction(() => getComputedStyle(document.querySelector('.weather-world')).opacity === '1')
  await page.unroute('**/maps/horizon.webp', hold)
}

async function checkResume(page) {
  const result = await page.locator('.weather-world').evaluate(async (world) => {
    const canvas = world.querySelector('canvas')
    const frame = () => canvas.toDataURL()
    const clouds = world.querySelector('.cloud-bank')
    const next = () => new Promise((resolve) => requestAnimationFrame(resolve))
    const original = frame()
    window.dispatchEvent(new Event('pagehide'))
    canvas.style.height = '0'
    await next()
    await next()
    const held = original === frame() && getComputedStyle(clouds).animationPlayState === 'paused'
    canvas.style.height = ''
    // Simulate the WebView reclaiming its graphics buffer while the page is hidden.
    canvas.getContext('2d').clearRect(0, 0, canvas.width, canvas.height)
    window.dispatchEvent(new Event('pageshow'))
    const restored = original === frame() && getComputedStyle(world).opacity === '1'
    return { held, restored, running: getComputedStyle(clouds).animationPlayState === 'running' }
  })
  assert.deepEqual(result, { held: true, restored: true, running: true })
}

async function checkOptions(page, mobile) {
  const tap = (name) => page.getByRole('button', { name, exact: true }).click()
  const toggle = (name) => page.getByRole('switch', { name })
  await page.locator('.meta .earth').waitFor()
  assert.equal(await page.locator('.thermal,.briefing,.metric-tip,.feels-like').count(), 0)
  await tap('设置')
  const switches = page.getByRole('switch')
  assert.equal(await switches.count(), mobile ? 3 : 2)
  assert.equal(await page.locator('[role=switch][aria-checked=true]').count(), 0)
  if (mobile) {
    const awake = toggle('屏幕常亮')
    assert.equal(await page.evaluate(() => window.held), 0)
    await awake.click()
    await page.waitForFunction(() => window.held === 1)
    await page.evaluate(() => window.dispatchEvent(new Event('pagehide')))
    await page.waitForFunction(() => window.held === 0)
    await page.evaluate(() => window.dispatchEvent(new Event('pageshow')))
    await page.waitForFunction(() => window.held === 1)
    await awake.click()
    await page.waitForFunction(() => window.held === 0)
    await page.evaluate(() => {
      window.deny = true
    })
    await awake.click()
    await page.getByText(/省电设置/).waitFor()
    assert.equal(await awake.getAttribute('aria-checked'), 'false')
  }
  await toggle('效果增强').click()
  await tap('关闭')
  await page.locator('.weather-world .cold .frost').waitFor()
  assert.equal(await page.locator('.briefing').count(), 0)
  assert.equal(
    await page.locator('.thermal-mist').evaluate((el) => getComputedStyle(el).animationName),
    'none',
  )
  await tap('设置')
  await toggle('生存建议').click()
  await tap('关闭')
  await page.reload()
  await page.locator('.meta .earth').waitFor()
  await page.locator('.weather-world .cold .frost').waitFor()
  assert.equal(await page.locator('.metric-tip').count(), 4)
  assert.match(await page.locator('.briefing').innerText(), /保温/)
  await page.locator('.hour').nth(2).click()
  await page.locator('.squall .storm-light').waitFor()
  assert.match(await page.locator('.briefing').innerText(), /雷暴/)
  assert.match(await page.locator('.metric-tip').first().innerText(), /停飞/)
  await page.locator('.hour').nth(4).click()
  await page.locator('.weather-world .heat').waitFor()
  assert.equal(await page.locator('.temperature span').innerText(), '9')
  assert.match(await page.locator('.feels-like').innerText(), /39°/)
  assert.match(await page.locator('.briefing').innerText(), /降温/)
  await page.locator('.day button').nth(2).click()
  assert.match(await page.locator('.day-tip').innerText(), /雷暴/)
  await tap('设置')
  await toggle('效果增强').click()
  await tap('关闭')
  assert.equal(await page.locator('.thermal,.feels-like').count(), 0)
  assert.equal(await page.locator('.briefing').count(), 1)
  console.log(mobile ? 'mobile' : 'desktop', 'opt-in effects and survival tips passed')
}

async function checkDialogBack(page) {
  const dialog = page.locator('dialog[open]')
  const tap = (name, scope = page) => scope.getByRole('button', { name, exact: true }).click()
  const panel = (type) => page.locator('dialog.' + type + '-popup[open]').waitFor()
  const home = async () => {
    await dialog.waitFor({ state: 'detached' })
    assert.equal(await page.evaluate(() => history.state?.orbitPanel), undefined)
    assert.equal(await page.evaluate(() => document.body.style.overflow), '')
  }
  const start = page.url()
  await tap('设置')
  await tap('数据来源与说明', dialog)
  await panel('about')
  await page.goBack()
  await panel('settings')
  await page.goBack()
  await home()
  await tap('收藏地点')
  await page.keyboard.press('Escape')
  await home()
  await tap('切换星球')
  await tap('火星', dialog)
  await panel('map')
  // The Android activity dispatches cancel on the open dialog for system Back.
  await dialog.dispatchEvent('cancel', { cancelable: true })
  await panel('planets')
  await page.goBack()
  await home()
  await tap('放大选择位置')
  await panel('map')
  await page.goBack()
  await home()
  await tap('设置')
  await tap('数据来源与说明', dialog)
  await tap('返回设置', dialog)
  await panel('settings')
  await tap('数据来源与说明', dialog)
  await tap('关闭', dialog)
  await home()
  assert.equal(page.url(), start)
  console.log('Dialog Back, Escape, nested panels, explicit close and history cleanup passed')
}

async function checkLocation(page) {
  const click = (name) => page.getByRole('button', { name, exact: true }).click()
  const lat = page.getByLabel('纬度', { exact: true })
  const lon = page.getByLabel('经度', { exact: true })
  const read = () => page.evaluate(() => JSON.parse(localStorage.getItem('orbit:place')))
  const coords = { latitude: -33.868831, longitude: 151.209336 }
  await page.evaluate(() => {
    window.gpsCalls = 0
    Object.defineProperty(navigator, 'geolocation', {
      value: {
        getCurrentPosition(ok, fail) {
          window.gpsCalls++
          window.reply = ok
          window.refuse = fail
        },
      },
    })
  })
  await page.locator('.tool-btn.locate').click()
  await page.locator('.gps-status').waitFor()
  const request = page.waitForRequest((r) => r.url().includes('/api/weather?'))
  await page.evaluate((coords) => window.reply({ coords }), coords)
  const query = new URL((await request).url()).searchParams
  assert.equal(query.get('lat'), '-33.8688')
  assert.equal(query.get('lon'), '151.2093')
  await page.locator('.meta .earth').waitFor()
  assert.equal((await read()).name, '我的位置')
  await click('切换星球')
  await click('火星')
  assert.equal(await lat.inputValue(), '-33.8688')
  assert.notEqual(await lon.inputValue(), '151.2093')
  const mapped = +(await lon.inputValue())
  assert.equal(await page.locator('.target strong').innerText(), '我的位置')
  assert.equal(await page.locator('dialog .locate-action').innerText(), '使用我的位置')
  assert.doesNotMatch(await page.locator('dialog').innerText(), /151.21°E|地球坐标|映射|换算|从地球定位/)
  assert.equal(await page.evaluate(() => window.gpsCalls), 1)
  await click('查看天气')
  await page.locator('.weather-world.mars').waitFor()
  await page.locator('.hour').nth(2).click()
  assert.deepEqual(await read(), { body: 'mars', name: '我的位置', lat: -33.8688, lon: mapped })
  assert.equal(await page.locator('.tool-btn.locate').getAttribute('aria-label'), '使用我的位置')
  assert.match(await page.title(), /火星 · 我的位置/)
  await click('放大选择位置')
  const gps = page.locator('dialog .locate-action')
  await gps.click()
  await page.evaluate(() => window.refuse({ code: 1 }))
  await page.getByText(/允许访问位置/).waitFor()
  assert.equal(+(await lon.inputValue()), mapped)
  await gps.click()
  await page.evaluate(() => window.reply({ coords: { latitude: 25, longitude: -122 } }))
  await page.waitForFunction(() => document.querySelector('.coords-entry input').value === '25')
  assert.equal(await lat.inputValue(), '25')
  await gps.click()
  assert.ok(await page.locator('dialog .primary').isDisabled())
  await lat.fill('12.5')
  await page.evaluate((coords) => window.reply({ coords }), coords)
  assert.equal(await lat.inputValue(), '12.5')
  await click('查看天气')
  await click('切换星球')
  await click('月球')
  assert.notEqual(await page.locator('.target strong').innerText(), '我的位置')
  await click('关闭')
  assert.equal((await read()).lat, 12.5)
  console.log('Earth fix, cross-world mapping, denied permission and stale responses passed')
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
  page.on('console', (msg) => {
    if (msg.text().includes('Falling back to Canvas 2D')) errors.push(msg.text())
  })
  // Exercise the shader on headless Chromium even when only SwiftShader
  // is installed. Browsers can omit this optional driver information.
  if (!mobile)
    await page.addInitScript(() => {
      if (!window.WebGL2RenderingContext) return
      const get = WebGL2RenderingContext.prototype.getExtension
      WebGL2RenderingContext.prototype.getExtension = function (name) {
        return name === 'WEBGL_debug_renderer_info' ? null : get.call(this, name)
      }
    })
  if (mobile)
    await page.addInitScript(() => {
      window.held = 0
      Object.defineProperty(navigator, 'wakeLock', {
        value: {
          async request(kind) {
            if (window.deny || kind !== 'screen') throw new DOMException('Denied', 'NotAllowedError')
            window.held++
            const lock = new EventTarget()
            lock.release = async () => {
              window.held--
              lock.dispatchEvent(new Event('release'))
            }
            return lock
          },
        },
      })
    })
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
  await checkFirstScene(page)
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
    if (sky === 'rain') await checkResume(page)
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
  await click('放大')
  await click('放大')
  await checkDrag(page)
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
  const refresh = Promise.withResolvers()
  await page.route(
    '**/api/weather?*',
    async (route) => {
      await refresh.promise
      await route.fulfill({ json: data })
    },
    { times: 1 },
  )
  try {
    await page.reload({ waitUntil: 'domcontentloaded' })
    await page.locator('.app.still .weather-world.earth.rain').waitFor()
    await page.locator('.meta .cache').waitFor()
  } finally {
    refresh.resolve()
  }
  await page.locator('.meta .earth').waitFor()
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
  await checkOptions(page, mobile)
  await checkLocation(page)
  await checkDialogBack(page)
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
