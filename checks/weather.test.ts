import { sunlight } from '../src/sun'
import { lighting } from '../src/renderer'
import test from 'node:test'
import assert from 'node:assert/strict'
import { project, pick } from '../src/projection'
import { bodies, identify, initial, sites, wrap } from '../src/planets'
import { model, parseEarth, marsSol, clock, temp, speed } from '../src/weather'

test('orthographic rays invert the rotated globe at the poles and the date line', () => {
  for (const lat of [-90, -57.1, 0, 12, 89.9, 90])
    for (const lon of [-180, -85, 145, 180])
      for (const tilt of [0, 10, 14]) {
        const view = { lat, lon, tilt }
        for (let i = -10; i <= 10; i++)
          for (let j = -10; j <= 10; j++) {
            const x = i / 10,
              y = j / 10
            const p = pick(x, y, view)
            if (x * x + y * y > 1) {
              assert.equal(p, null)
              continue
            }
            assert.ok(p && Math.abs(p.lat) <= 90 && Math.abs(p.lon) <= 180)
            const pt = project(p, view)
            assert.ok(Math.hypot(pt.x - x, pt.y - y) < 1e-6)
            assert.ok(pt.z >= -1e-6)
          }
      }
})

test('location lookup names the place without moving weather coordinates', () => {
  const near = identify('earth', { lat: 39.92, lon: 116.41 })
  assert.equal(near.name, '北京')
  assert.equal(near.lat, 39.92)
  assert.equal(near.lon, 116.41)
  assert.equal(identify('earth', { lat: 0, lon: -150 }).name, '太平洋')
  assert.equal(identify('earth', { lat: 55.75, lon: 37.61 }).name, '莫斯科')
  assert.equal(identify('mars', { lat: -13.91, lon: -59.24 }).name, '水手峡谷')
})

test('Mars solar day is about 24h39m and east-positive', () => {
  const now = Date.UTC(2026, 2, 20)
  assert.ok(Math.abs(marsSol(now + 88775244, 0) - marsSol(now, 0) - 1) < 0.00001)
  assert.ok(Math.abs(marsSol(now, 30) - marsSol(now, 0) - 2 / 24) < 1e-8)
  const a = model(initial, now),
    b = model({ ...initial, lon: initial.lon + 180 }, now)
  assert.ok(Math.abs(wrap(b.hour - a.hour, 24) - 12) < 1e-6)
  assert.notEqual(a.temp, b.temp)
})

test('all models provide finite physical readings and ordered seven-day ranges', () => {
  for (const body of bodies)
    for (const p of [...sites(body), { body, name: '极点', lat: 90, lon: -180 }]) {
      const data = model(p, Date.UTC(2026, 1, 22, 23, 58))
      assert.equal(data.hours.length, 24)
      assert.equal(data.days.length, 7)
      assert.ok(data.hours.every((h) => Number.isFinite(h.temp) && h.temp >= -273.15 && h.wind >= 0))
      assert.ok(data.days.every((d) => d.high >= d.low))
      assert.ok(data.temp >= data.days[0].low && data.temp <= data.days[0].high)
      assert.ok(data.pressure >= 0 && data.solar >= 0)
      if (body === 'mercury' || body === 'moon') assert.equal(data.wind, 0)
    }
})

test('weather mapping uses local midnight, weather codes and local timezone', () => {
  const time = (i: number) => new Date(Date.UTC(2025, 3, 1, i)).toISOString().slice(0, 16)
  const hourly = Array.from({ length: 168 }, (_, i) => time(i))
  const data = parseEarth(
    {
      utc_offset_seconds: 28800,
      current: {
        time: '2025-04-01T23:30',
        temperature_2m: 4,
        wind_speed_10m: 5,
        wind_direction_10m: 260,
        surface_pressure: 1014,
        relative_humidity_2m: 63,
        weather_code: 0,
        is_day: 0,
      },
      hourly: {
        time: hourly,
        temperature_2m: hourly.map(() => 5),
        wind_speed_10m: hourly.map(() => 4),
        weather_code: hourly.map(() => 71),
        is_day: hourly.map(() => 0),
      },
      daily: {
        time: hourly.slice(0, 7).map((_, i) => time(i * 24).slice(0, 10)),
        temperature_2m_min: Array(7).fill(2),
        temperature_2m_max: Array(7).fill(12),
        wind_speed_10m_max: Array(7).fill(6),
        weather_code: Array(7).fill(95),
      },
    },
    Date.UTC(2025, 3, 1, 15, 38),
  )
  assert.equal(clock(data.hour), '23:38')
  assert.equal(data.hours[1].label, '00:00')
  assert.equal(data.hours[1].desc, '降雪')
  assert.equal(data.hours[1].time, Date.UTC(2025, 3, 1, 16))
  assert.equal(data.hours[1].tomorrow, true)
  assert.equal(data.hours[1].day, false)
  assert.equal(data.sky, 'night')
  assert.equal(data.days[2].label, '周四')
  assert.equal(data.days[2].sky, 'storm')
  assert.equal(data.stamp, Date.UTC(2025, 3, 1, 15, 30))
})

test('temperature and wind units follow preferences', () => {
  assert.equal(temp(0, { temp: '°F', speed: 'm/s' }), '32°')
  assert.equal(temp(-273.15, { temp: 'K', speed: 'km/h' }), '0 K')
  assert.equal(speed(10, { temp: '°C', speed: 'km/h' }), 36)
})

test('illumination at the selected point agrees with modeled day and night, even after rotation', async () => {
  const time = Date.UTC(2026, 10, 25, 4, 36)
  for (const body of bodies) {
    const place = sites(body)[0]
    const view = { lon: 171, lat: -42, tilt: 12 }
    const p = project(place, view)
    for (const hour of model(place, time).hours) {
      const sun = lighting(place.body, view, hour.time)
      assert.ok(Math.abs(Math.hypot(sun.x, sun.y, sun.z) - 1) < 1e-7)
      assert.equal(sun.x * p.x + sun.y * p.y + sun.z * p.z > 0, hour.day)
    }
  }
})
test('the same Mars forecast slot stays fixed across refreshes and uses Martian hours', () => {
  const now = Date.UTC(2026, 11, 23, 15, 28)
  const a = model(initial, now).hours,
    b = model(initial, now + 15000).hours
  assert.ok(Math.abs(a[3].time - b[3].time) < 2)
  assert.ok(Math.abs(a[3].time - a[2].time - 3600000 * 1.0274912517) < 2)
  assert.equal(a.find((h) => h.label === '00:00')?.tomorrow, true)
})

// NASA/JPL Horizons (https://ssd.jpl.nasa.gov/api/horizons.api), observer
// quantities 15 and 21 at 2026-06-21 12:00 UT. Observed from Earth, except Earth
// from the Moon. References converted to east-positive planetocentric degrees
// using target radii. Subtract the one-way light time to get the emission epoch.
test('subsolar coordinates agree with independent Horizons samples', () => {
  const reference = [
    ['mercury', 6.0761125, 123.04694, -0.01246],
    ['venus', 9.26306462, 131.2199, -1.88746],
    ['earth', 0.02146082, 0.45954, 23.43785],
    ['moon', 0.021465, 102.27287, 1.36616],
    ['mars', 17.74444466, -145.21704, -20.38235],
    ['jupiter', 51.13472685, 147.96482, 0.76738],
    ['saturn', 80.27422675, -52.90753, -6.14201],
    ['uranus', 169.3303395, -87.2309, 72.21153],
    ['neptune', 248.98454846, 144.3547, -19.15264],
  ] as const
  for (const [body, minutes, lon, lat] of reference) {
    const sun = sunlight(body, Date.UTC(2026, 5, 21, 12) - minutes * 60000)
    assert.ok(Math.abs(wrap(sun.lon - lon + 180) - 180) < 0.1, body + ' longitude')
    assert.ok(Math.abs(sun.lat - lat) < 0.01, body + ' latitude')
  }
})

test('moving and tilting the camera never changes the sunlight on a given geographic point', () => {
  const time = Date.UTC(2026, 11, 26, 17, 20)
  for (const body of bodies) {
    const point = sites(body)[0]
    const center = lighting(body, { ...point, tilt: 0 }, time).z
    for (const lon of [-180, -126, 0, 83, 180])
      for (const lat of [-90, -25, 0, 30, 90]) {
        const view = { lon, lat, tilt: 14 }
        const p = project(point, view)
        const s = lighting(body, view, time)
        assert.ok(Math.abs(center - (p.x * s.x + p.y * s.y + p.z * s.z)) < 1e-12)
      }
  }
})
