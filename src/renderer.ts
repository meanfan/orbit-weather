import { radians, planets, wrap, type Body } from './planets'
import { project, type View } from './projection'
import { sunlight } from './sun'
import { levelFor, mipmaps, sample } from './sampling'

export type Texture = ImageData & { clouds?: ImageData; night?: ImageData }
const maps = new Map<Body, Promise<Texture>>()
const thumbs = new Map<Body, Promise<Texture>>()
async function readTexture(file: string, thumb: boolean): Promise<ImageData> {
  const image = new Image()
  image.src = '/maps/' + file + '.jpg'
  await image.decode()
  const canvas = document.createElement('canvas')
  const width = (canvas.width = thumb ? 512 : image.naturalWidth),
    height = (canvas.height = thumb ? 256 : image.naturalHeight)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0, width, height)
  return ctx.getImageData(0, 0, width, height)
}

export function texture(body: Body, thumb = false) {
  if (thumb && maps.has(body)) return maps.get(body)!
  const cache = thumb ? thumbs : maps
  if (!cache.has(body)) {
    // Full-resolution Earth has three layers. Bound the decoded texture cache on phones.
    if (!thumb && cache.size >= 3) cache.delete(cache.keys().next().value!)
    const surface =
      body === 'earth'
        ? Promise.all([
            readTexture(body, thumb),
            readTexture('earth_clouds', thumb),
            readTexture('earth_night', thumb),
          ]).then(([base, clouds, night]) => Object.assign(base, { clouds, night }))
        : readTexture(body, thumb)
    cache.set(
      body,
      surface.catch((err) => {
        cache.delete(body)
        throw err
      }),
    )
  }
  const value = cache.get(body)!
  cache.delete(body)
  cache.set(body, value)
  return value
}

export type Lighting = ReturnType<typeof project> & { cloudPhase: number }
export function lighting(body: Body, view: View, time: number): Lighting {
  // Only the camera basis changes on drag. Both a geographic normal and the
  // sun are transformed by project(), so their dot product is invariant.
  return { ...project(sunlight(body, time), view), cloudPhase: wrap(time / 86400000, 90) / 90 }
}
export function cameraBasis(view: View) {
  return {
    ct: Math.cos(view.tilt * radians),
    st: Math.sin(view.tilt * radians),
    cp: Math.cos(view.lat * radians),
    sp: Math.sin(view.lat * radians),
  }
}
export function material(body: Body) {
  const bare = !!planets[body].bare
  const relief = body === 'mars' ? 0.0024 : bare ? 0.0034 : body === 'jupiter' ? 0.001 : 0
  return { bare, relief }
}
function sat(t: number) {
  return Math.min(1, Math.max(0, t))
}
function smooth(t: number) {
  const u = sat(t)
  return u * u * (3 - 2 * u)
}
const frames = new WeakMap<HTMLCanvasElement, ImageData>()
// Orthographic sphere ray casting. The lighting and pick functions use the same
// camera basis, including axial tilt. No WebGL or GPU readback is required.
export function renderGlobe(
  canvas: HTMLCanvasElement,
  dim: number,
  map: Texture,
  body: Body,
  view: View,
  sun: Lighting,
) {
  const ctx = canvas.getContext('2d')!
  let pixels = frames.get(canvas)
  if (!pixels || dim !== pixels.width) {
    canvas.width = canvas.height = dim
    pixels = ctx.createImageData(dim, dim)
    frames.set(canvas, pixels)
  }
  const out = pixels.data
  const surface = mipmaps(map)
  const clouds = map.clouds && mipmaps(map.clouds)
  const night = map.night && mipmaps(map.night)
  const { ct, st, cp, sp } = cameraBasis(view)
  const lon = view.lon / 360 + 0.5
  const mars = body === 'mars'
  const { bare, relief } = material(body)
  const eastSun = sun.x * ct + sun.y * st,
    upSun = sun.y * ct - sun.x * st
  const northSun = upSun * cp + sun.z * sp,
    fwdSun = sun.z * cp - upSun * sp
  const halfNorm = 1 / Math.sqrt(Math.max(0.00001, 2 + 2 * sun.z))
  const r = dim / 2
  const equator = Math.PI * dim * Math.SQRT2
  for (let j = 0; j < dim; j++) {
    const y = 1 - (j + 0.5) / r
    const half = Math.sqrt(1 - y * y) * r
    for (let i = Math.max(0, Math.round(r - half)); i < r + half - 0.5; i++) {
      const x = (i + 0.5) / r - 1
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      const east = x * ct + y * st,
        up = y * ct - x * st
      const north = up * cp + z * sp,
        forward = z * cp - up * sp
      const u = lon + Math.atan2(east, forward) / (Math.PI * 2)
      const v = 0.5 - Math.asin(Math.max(-1, Math.min(1, north))) / Math.PI
      // Each screen pixel covers more texels near the limb and the poles.
      // Pick the closest power of two to the projected map width.
      const cosLat = Math.sqrt(Math.max(0, 1 - north * north))
      const maxWidth = equator * Math.sqrt(z * cosLat)
      const layer = levelFor(surface, maxWidth)
      const k = (j * dim + i) * 4
      const dot = x * sun.x + y * sun.y + z * sun.z
      const limb = 1 - z,
        limb2 = limb * limb,
        haze = limb2 * limb,
        edge = haze * haze
      const day = smooth(0.5 + dot * (bare ? 75 : mars ? 8 : 5.7))
      let incidence = dot
      if (relief && day > 0) {
        const du = 1 / layer.width,
          dv = 1 / layer.height
        const dx = sample(layer, u + du, v, 1) - sample(layer, u - du, v, 1)
        const dy = sample(layer, u, v - dv, 1) - sample(layer, u, v + dv, 1)
        const scale = (relief * layer.width) / (map.width * Math.max(Math.sqrt(0.025), cosLat))
        incidence -= scale * (dx * (eastSun * forward - fwdSun * east) + dy * (northSun - dot * north))
      }
      let direct = day * (0.28 + 0.78 * Math.sqrt(sat(incidence)))
      // Intersect the sun ray with Saturn's equatorial ring plane.
      if (body === 'saturn' && Math.abs(northSun) > 0.002) {
        const t = -north / northSun
        if (t > 0) {
          const radius = Math.sqrt(1 + 2 * t * dot + t * t)
          const ring = smooth((radius - 1.23) * 13) * smooth((2.15 - radius) * 12)
          direct *= 1 - ring * (radius > 1.87 && radius < 1.93 ? 0.12 : 0.49)
        }
      }
      const rim = (haze * 0.6 + edge * 0.73 + edge * edge * 0.65) * (0.05 + direct)
      const ambient = 0.11 + 0.075 * (1 - day)
      let red = sample(layer, u, v),
        green = sample(layer, u, v, 1),
        blue = sample(layer, u, v, 2)
      if (mars) {
        const tone = ambient + direct
        red = (red * 1.1 - 21) * tone + rim * 138 - 6 * (1 - day)
        green = (green * 1.14 - 12) * tone + rim * 126 + 4 * (1 - day)
        blue = (blue * 1.12 - 8) * tone + rim * 115 + 18 * (1 - day)
      } else if (clouds && night) {
        // Distinct material responses for ocean, land, clouds and city lights.
        const water = sat((blue - red - 12) * 0.034)
        const glint = sat((dot + z) * halfNorm)
        const spec = water && day ? water * day * (0.78 * glint ** 104 + 0.26 * glint ** 15) : 0
        const cloudLayer = levelFor(clouds, maxWidth)
        const cu = u - sun.cloudPhase
        const alpha = sample(cloudLayer, cu, v) / 270
        const shadowU = cu + (3 * (eastSun * forward - fwdSun * east)) / clouds[0].width
        const shadowV = v - (3 * (northSun - dot * north)) / clouds[0].height
        const shade = day ? sample(cloudLayer, shadowU, shadowV) / 760 : 0
        const ground = direct * (1 - alpha) * (1 - shade) + ambient * 0.64
        const cloud = alpha * (direct * 240 + 18)
        const lamp = day < 1 ? sample(levelFor(night, maxWidth), u, v) : 0
        const emission = Math.max(0, lamp - 18) * (1 - day) * (1 - alpha * 0.7)
        red = red * ground + spec * 211 + cloud + rim * 70 + emission * 1.95
        green = (green + 13) * ground + spec * 217 + cloud + rim * 150 + emission * 1.32 + 6
        blue = (blue + 34) * ground + spec * 237 + cloud + rim * 290 + emission * 0.71 + 17
      } else {
        const tone = ambient + direct,
          scatter = bare ? 0.35 : 1
        red = red * tone + rim * 108 * scatter
        green = green * tone + rim * 123 * scatter
        blue = blue * tone + rim * 145 * scatter
      }
      // A faint blue edge separates the shadowed hemisphere from deep space.
      const fill = (1 - day) * (0.3 * limb2 + 0.7 * edge)
      out[k] = red + 3 + fill * 16
      out[k + 1] = green + 4 + fill * 27
      out[k + 2] = blue + 9 + fill * 46
      out[k + 3] = Math.min(255, z * z * r * 215)
    }
  }
  ctx.putImageData(pixels, 0, 0)
}
