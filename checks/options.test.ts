import test from 'node:test'
import assert from 'node:assert/strict'
import { exposure } from '../src/exposure'
import { dailyTip, survivalTips } from '../src/survival'
import { bodies, sites } from '../src/planets'
import { model } from '../src/weather'
import { english } from '../src/messages'

test('intensities saturate at extreme temperatures and react to sand and wind', () => {
  assert.deepEqual(exposure('earth', 'sun', 20, 2), { heat: 0, cold: 0, squall: 0 })
  assert.equal(exposure('venus', 'cloud', 464, 1).heat, 1)
  assert.equal(exposure('moon', 'night', -187, 0).cold, 1)
  assert.ok(exposure('mars', 'wind', -30, 11).squall > 0.7)
  assert.ok(exposure('earth', 'storm', 23, 3).squall > 0.7)
  assert.equal(exposure('neptune', 'wind', -200, 280).squall, 1)
})

test('every world has bilingual guidance for all readings and forecast days', () => {
  for (const body of bodies) {
    const data = model(sites(body)[0], Date.UTC(2026, 2, 20, 10))
    for (const h of data.hours) {
      const tips = survivalTips(body, h, { ...data, ...h })
      for (const tip of Object.values(tips)) {
        assert.match(tip, /\p{Script=Han}/u)
        assert.doesNotMatch(english[tip], /\p{Script=Han}/u)
      }
    }
    for (const d of data.days) assert.ok(english[dailyTip(body, d)])
  }
})

test('tips respond independently to apparent temperature, pressure, wind and moisture', () => {
  const earth = model(sites('earth')[0], Date.UTC(2026, 2, 20, 10))
  const hour = { ...earth.hours[0], temp: 22, apparent: 38 }
  const hot = survivalTips('earth', hour, { ...earth, humidity: 88, pressure: 1020, wind: 3 })
  const cold = survivalTips(
    'earth',
    { ...hour, apparent: -7 },
    { ...earth, humidity: 17, pressure: 740, wind: 17 },
  )
  for (const k of ['temperature', 'humidity', 'pressure', 'wind'] as const) assert.notEqual(hot[k], cold[k])
  assert.equal(hot.gravity, cold.gravity)
  assert.match(english[hot.temperature], /Cool down/)
  const mars = model(sites('mars')[0], Date.UTC(2026, 2, 20, 10))
  assert.notEqual(survivalTips('mars', mars, mars).pressure, hot.pressure)
  assert.notEqual(
    survivalTips('mars', mars, { ...mars, solar: 0 }).solar,
    survivalTips('mars', mars, { ...mars, solar: 500 }).solar,
  )
})
