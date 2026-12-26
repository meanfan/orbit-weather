import { radians, planets, wrap, type Body, type Place } from './planets'
import { project, type View } from './projection'
import { sunlight } from './weather'

type Texture = ImageData & { clouds?: ImageData; night?: ImageData }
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

export type Lighting = { x: number; y: number; z: number; solar: boolean; cloudPhase: number }
export function lighting(place: Place, view: View, time?: number, solar = false): Lighting {
  if (time == null) return { x: -0.72, y: 0.54, z: 0.436, solar: false, cloudPhase: 0 }
  const sun = sunlight(place.body, time)
  const cloudPhase = wrap(time / 86400000, 90) / 90
  if (solar) return { ...project(sun, view), solar, cloudPhase }
  // Art light tracks the local solar elevation but keeps the map readable at midnight.
  const elevation = project(sun, { ...place, tilt: 0 }).z
  const z = 0.424 + 0.235 * elevation
  const angle = 0.655 + 0.19 * Math.sin((place.lon - sun.lon) * radians)
  const radial = Math.sqrt(1 - z * z)
  return { x: -radial * Math.cos(angle), y: radial * Math.sin(angle), z, solar, cloudPhase }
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
  const { width: w, height: h, data, clouds, night } = map
  const ct = Math.cos(view.tilt * radians),
    st = Math.sin(view.tilt * radians)
  const cp = Math.cos(view.lat * radians),
    sp = Math.sin(view.lat * radians)
  const lon = view.lon / 360 + 1.5
  const mars = body === 'mars',
    bare = planets[body].bare
  const eastSun = sun.x * ct + sun.y * st,
    upSun = sun.y * ct - sun.x * st
  const northSun = upSun * cp + sun.z * sp,
    fwdSun = sun.z * cp - upSun * sp
  const halfNorm = 1 / Math.sqrt(Math.max(0.00001, 2 + 2 * sun.z))
  const relief = mars ? 0.0024 : bare ? 0.0034 : body === 'jupiter' ? 0.001 : 0
  const r = dim / 2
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
      const tx = lon + Math.atan2(east, forward) / (Math.PI * 2)
      const u = tx - Math.floor(tx),
        v = 0.5 - Math.asin(Math.max(-1, Math.min(1, north))) / Math.PI
      const px = (u * w) | 0,
        py = Math.min(h - 1, (v * h) | 0)
      const index = (py * w + px) * 4,
        k = (j * dim + i) * 4
      const dot = x * sun.x + y * sun.y + z * sun.z
      const limb = 1 - z,
        limb2 = limb * limb,
        haze = limb2 * limb,
        edge = haze * haze
      let incidence = dot
      if (relief && py > 0 && py < h - 1) {
        // Approximate local slopes from the texture's luminance gradient. Project
        // light into east and north tangents, not the image's screen axes.
        const dx =
          data[index + (px === w - 1 ? 4 - w * 4 : 4) + 1] - data[index + (px === 0 ? w * 4 - 4 : -4) + 1]
        const dy = data[index - 4 * w + 1] - data[index + 4 * w + 1]
        const scale = relief / Math.sqrt(Math.max(0.025, 1 - north * north))
        incidence -= scale * (dx * (eastSun * forward - fwdSun * east) + dy * (northSun - dot * north))
      }
      const day = smooth((dot + 0.124) * 4.2)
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
      const ambient = sun.solar ? 0.128 : 0.084
      let red = data[index],
        green = data[index + 1],
        blue = data[index + 2]
      if (mars) {
        const tone = ambient + direct
        red = (red * 1.1 - 21) * tone + rim * 138 + 10 * (1 - day)
        green = (green * 1.14 - 12) * tone + rim * 126
        blue = (blue * 1.12 - 8) * tone + rim * 115 + 9 * (1 - day)
      } else if (clouds && night) {
        // Distinct material responses for ocean, land, clouds and city lights.
        const water = sat((blue - red - 12) * 0.034)
        const glint = sat((dot + z) * halfNorm)
        const spec = water * day * (0.78 * glint ** 104 + 0.26 * glint ** 15)
        const cu = Math.floor((u + 1 - sun.cloudPhase) * clouds.width) % clouds.width
        const cv = Math.min(clouds.height - 1, (v * clouds.height) | 0)
        const alpha = clouds.data[(cv * clouds.width + cu) * 4] / 270
        const shade = clouds.data[(cv * clouds.width + ((cu + clouds.width - 3) % clouds.width)) * 4] / 760
        const ground = direct * (1 - alpha) * (1 - shade) + ambient * 0.64
        const cloud = alpha * (direct * 240 + 18)
        const lamp =
          4 * (Math.min(night.height - 1, (v * night.height) | 0) * night.width + ((u * night.width) | 0))
        const emission = Math.max(0, night.data[lamp] - 18) * (1 - day) * (1 - alpha * 0.7)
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
