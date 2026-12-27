import { planets, wrap, type Body, type Place, type Point } from './planets'
import { sunlight } from './sun'

export type EarthFix = Point & { at: number }

export function earthFix(
  coords: Pick<GeolocationCoordinates, 'latitude' | 'longitude'>,
  at: number,
): EarthFix {
  const { latitude, longitude } = coords
  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180
  )
    throw new RangeError('Invalid device coordinates')
  return { lat: +latitude.toFixed(4), lon: +longitude.toFixed(4), at }
}

// A correspondence for exploring other worlds, not a second GPS reading.
// Match latitude and local apparent solar time at one instant. Westward
// rotation reverses the direction from solar noon towards afternoon.
export function mapLocation(body: Body, { lat, lon, at }: EarthFix): Place {
  if (body === 'earth') return { body, lat, lon, name: '我的位置' }
  const hourAngle = lon - sunlight('earth', at).lon
  const offset = Math.sign(planets[body].solarHours) * hourAngle
  const mapped = wrap(sunlight(body, at).lon + offset + 180) - 180
  return { body, lat, lon: +mapped.toFixed(4), name: '地球映射点' }
}
