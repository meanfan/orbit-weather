import { clamp, radians, wrap, type Point } from './planets'

export type View = Point & { tilt: number }

// Orthographic camera. Positive screen y points up, and the visible hemisphere has z >= 0.
export function project(p: Point, view: View) {
  const lat = p.lat * radians,
    d = (p.lon - view.lon) * radians
  const center = view.lat * radians,
    tilt = view.tilt * radians
  const east = Math.cos(lat) * Math.sin(d),
    north = Math.sin(lat),
    fwd = Math.cos(lat) * Math.cos(d)
  const up = north * Math.cos(center) - fwd * Math.sin(center)
  return {
    x: east * Math.cos(tilt) - up * Math.sin(tilt),
    y: up * Math.cos(tilt) + east * Math.sin(tilt),
    z: north * Math.sin(center) + fwd * Math.cos(center),
  }
}

export function pick(x: number, y: number, view: View): Point | null {
  if (x * x + y * y > 1) return null
  const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
  const center = view.lat * radians,
    tilt = view.tilt * radians
  const east = x * Math.cos(tilt) + y * Math.sin(tilt),
    up = y * Math.cos(tilt) - x * Math.sin(tilt)
  const north = up * Math.cos(center) + z * Math.sin(center)
  const fwd = z * Math.cos(center) - up * Math.sin(center)
  return {
    lat: Math.asin(clamp(north, -1, 1)) / radians,
    lon: wrap(view.lon + Math.atan2(east, fwd) / radians + 180) - 180,
  }
}
