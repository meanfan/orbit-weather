import assert from 'node:assert/strict'
import test from 'node:test'
import { earthFix, mapLocation } from '../src/location'
import { bodies, wrap } from '../src/planets'
import { placeLabel } from '../src/placeNames'
import { sunlight } from '../src/sun'

const at = Date.UTC(2026, 2, 20, 3, 5)
const sydney = earthFix({ latitude: -33.868831, longitude: 151.209336 }, at)

test('Earth keeps device coordinates without snapping to a city or storing the fix timestamp', () => {
  const place = mapLocation('earth', sydney)
  assert.deepEqual(place, { body: 'earth', name: '我的位置', lat: -33.8688, lon: 151.2093 })
  assert.equal(placeLabel(place, true), 'My location')
  for (const [latitude, longitude] of [
    [91, 0],
    [0, -181],
    [Infinity, 0],
    [0, NaN],
  ])
    assert.throws(() => earthFix({ latitude, longitude }, at), RangeError)
})

test('all eight other worlds preserve latitude and local solar time, including retrograde rotation', () => {
  for (const body of bodies) {
    if (body === 'earth') continue
    for (const fix of [
      sydney,
      { lat: 90, lon: 180, at },
      { lat: -90, lon: -180, at },
      { lat: 0, lon: 0, at: at + 345600000 },
    ]) {
      const mapped = mapLocation(body, fix)
      assert.equal(mapped.body, body)
      assert.equal(mapped.lat, fix.lat)
      assert.ok(Math.abs(mapped.lon) <= 180)
      assert.equal(placeLabel(mapped, false), '我的位置')
      assert.equal(placeLabel(mapped, true), 'My location')
      const earthAngle = fix.lon - sunlight('earth', fix.at).lon
      const sign = body === 'venus' || body === 'uranus' ? -1 : 1
      const angle = sign * (mapped.lon - sunlight(body, fix.at).lon)
      assert.ok(Math.abs(wrap(earthAngle - angle + 180) - 180) < 0.000051, body)
      assert.deepEqual(mapLocation(body, fix), mapped)
    }
  }
})

test('previously saved pins use the same label as new device locations', () => {
  const saved = { ...mapLocation('mars', sydney), name: '地球映射点' }
  assert.equal(placeLabel(saved, false), '我的位置')
  assert.equal(placeLabel(saved, true), 'My location')
})

test('a new fix changes the mapped longitude without moving a saved location', () => {
  const here = mapLocation('moon', sydney)
  const later = mapLocation('moon', { ...sydney, at: at + 3600000 })
  assert.ok(Math.abs(here.lon - later.lon) > 10)
  assert.deepEqual(mapLocation('moon', sydney), here)
})
