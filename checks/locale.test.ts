import test from 'node:test'
import assert from 'node:assert/strict'
import { bodies, sites, identify } from '../src/planets'
import { bodyLabel, matchesPlace, placeLabel } from '../src/placeNames'
import { geocodeURL } from '../src/meteo'
import { model, compass } from '../src/weather'
import { english } from '../src/messages'

test('each built-in landmark works in both languages, including offline searches', () => {
  for (const body of bodies) {
    assert.equal(bodyLabel(body, true).toLowerCase(), body)
    for (const place of sites(body)) {
      const en = placeLabel(place, true)
      assert.doesNotMatch(en, /\p{Script=Han}/u)
      assert.equal(placeLabel(place, false), place.name)
      assert.ok(matchesPlace(place, en.toUpperCase()))
      assert.ok(matchesPlace(place, place.name))
    }
  }
  assert.ok(matchesPlace(sites('moon')[2], 'von karman'))
  assert.ok(matchesPlace(sites('earth')[8], "xi'an"))
  assert.equal(placeLabel(identify('mars', { lat: 32, lon: 30 }), true), 'Northern midlatitudes')
  assert.equal(placeLabel(identify('earth', { lat: 55.75, lon: 37.61 }), true), 'Moscow')
  assert.equal(placeLabel(identify('earth', { lat: 0, lon: -150 }), true), 'Pacific Ocean')
  assert.equal(placeLabel({ ...sites('earth')[0], name: '我的位置' }, true), 'My location')
  for (const language of ['en', 'zh'] as const) {
    const result = new URL(geocodeURL('New York', language))
    assert.equal(result.searchParams.get('language'), language)
    assert.equal(result.searchParams.get('name'), 'New York')
  }
})
test('localized forecast labels cover all modeled worlds and compass directions', () => {
  for (const body of bodies) {
    const forecast = model(sites(body)[0], Date.UTC(2026, 2, 20, 3))
    for (const text of [
      forecast.timeLabel,
      ...[...forecast.hours, ...forecast.days].flatMap((x) => [x.label, x.desc]),
    ]) {
      if (/\p{Script=Han}/u.test(text)) assert.ok(Object.hasOwn(english, text), text)
    }
  }
  for (let deg = 0; deg < 360; deg += 45) assert.ok(Object.hasOwn(english, compass(deg)))
})
