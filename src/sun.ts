import {
  Body as Target,
  HelioVector,
  RotationAxis,
  MakeTime,
  GeoVector,
  Rotation_EQJ_EQD,
  RotateVector,
  EquatorFromVector,
  SiderealTime,
} from 'astronomy-engine'
import { radians as rad, wrap, type Body, type Point } from './planets'

const targets: Record<Exclude<Body, 'earth'>, Target> = {
  mercury: Target.Mercury,
  venus: Target.Venus,
  moon: Target.Moon,
  mars: Target.Mars,
  jupiter: Target.Jupiter,
  saturn: Target.Saturn,
  uranus: Target.Uranus,
  neptune: Target.Neptune,
}

// Earth uses the true equator/equinox of date and Greenwich apparent sidereal time.
// Elsewhere rotate the planet-to-Sun vector into IAU body-fixed coordinates.
// All output longitudes are positive east, including on retrograde bodies.
function subsolar(body: Body, ms: number): Point {
  const t = MakeTime(new Date(ms))
  if (body === 'earth') {
    const eq = EquatorFromVector(RotateVector(Rotation_EQJ_EQD(t), GeoVector(Target.Sun, t, true)))
    return { lat: eq.dec, lon: wrap((eq.ra - SiderealTime(t)) * 15 + 180) - 180 }
  }
  const target = targets[body]
  const v = HelioVector(target, t)
  const pole = RotationAxis(target, t)
  const a = pole.ra * 15 * rad,
    d = pole.dec * rad
  // The ascending node of the body's equator in EQJ is (-sin a, cos a, 0).
  // The second in-plane unit axis is north cross node. Negate v to face the Sun.
  const x = v.x * Math.sin(a) - v.y * Math.cos(a)
  const r = v.x * Math.cos(a) + v.y * Math.sin(a)
  const y = r * Math.sin(d) - v.z * Math.cos(d)
  const z = -r * Math.cos(d) - v.z * Math.sin(d)
  return {
    lat: Math.atan2(z, Math.hypot(x, y)) / rad,
    lon: wrap(Math.atan2(y, x) / rad - pole.spin + 180) - 180,
  }
}

// Reuse the hourly ephemerides across forecasts, map gestures and clock updates.
const recent = new Map<string, Point>()
export function sunlight(body: Body, ms: number): Point {
  const stamp = Math.round(ms)
  const key = body + ':' + stamp
  let value = recent.get(key)
  if (!value) {
    value = subsolar(body, stamp)
    if (recent.size >= 512) recent.delete(recent.keys().next().value!)
    recent.set(key, value)
  }
  return value
}
