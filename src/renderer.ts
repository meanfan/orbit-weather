import { radians, type Body } from './planets'
import type { View } from './projection'

type Texture = { data: Uint8ClampedArray; width: number; height: number }
const maps = new Map<Body, Promise<Texture>>()
async function readTexture(file: string): Promise<Texture> {
  const image = new Image()
  image.src = '/maps/' + file + '.jpg'
  await image.decode()
  const canvas = document.createElement('canvas')
  const width = (canvas.width = image.naturalWidth),
    height = (canvas.height = image.naturalHeight)
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  return ctx.getImageData(0, 0, width, height)
}

export function texture(body: Body) {
  if (!maps.has(body)) {
    maps.set(
      body,
      readTexture(body)
        .then(async (map) => {
          if (body === 'earth') {
            const cloud = await readTexture('earth_clouds')
            for (let i = 0; i < map.data.length; i += 4) {
              const w = cloud.data[i] / 340
              for (let c = 0; c < 3; c++) map.data[i + c] = map.data[i + c] * (1 - w) + w * 255
            }
          }
          return map
        })
        .catch((err) => {
          maps.delete(body)
          throw err
        }),
    )
  }
  return maps.get(body)!
}

// Cast a ray through each visible pixel onto a sphere. This also runs without WebGL.
// Light direction is fixed to the camera for terrain legibility at any longitude.
export function renderGlobe(canvas: HTMLCanvasElement, dim: number, map: Texture, body: Body, view: View) {
  const ctx = canvas.getContext('2d')!
  if (dim !== canvas.width || dim !== canvas.height) canvas.width = canvas.height = dim
  const pixels = ctx.createImageData(dim, dim),
    out = pixels.data
  const { width: w, height: h, data } = map
  const ct = Math.cos(view.tilt * radians),
    st = Math.sin(view.tilt * radians)
  const cp = Math.cos(view.lat * radians),
    sp = Math.sin(view.lat * radians)
  const lon = view.lon / 360 + 1.5
  const mars = body === 'mars',
    earth = body === 'earth'
  const r = dim / 2
  for (let j = 0; j < dim; j++) {
    const y = 1 - (j + 0.5) / r
    const half = Math.sqrt(1 - y * y) * r
    for (let i = Math.max(0, Math.round(r - half)); i < r + half - 0.5; i++) {
      const x = (i + 0.5) / r - 1
      const z = Math.sqrt(Math.max(0, 1 - x * x - y * y))
      const east = x * ct + y * st,
        up = y * ct - x * st
      const px = (((lon + Math.atan2(east, z * cp - up * sp) / (Math.PI * 2)) * w) | 0) % w
      const py = Math.min(
        h - 1,
        ((0.5 - Math.asin(Math.max(-1, Math.min(1, up * cp + z * sp))) / Math.PI) * h) | 0,
      )
      const u = (py * w + px) * 4,
        k = (j * dim + i) * 4
      const dot = -0.72 * x + 0.54 * y + 0.436 * z
      const light = Math.max(0, Math.min(1, (dot + 0.2) * 2.6))
      const limb = 1 - z
      const lit = Math.sqrt(Math.max(dot, 0)) * 0.75 + light * light * (3 - 2 * light) * 0.32
      const rim = (limb ** 3 * 0.75 + limb ** 10 * 0.68) * (lit + 0.045)
      let red = data[u],
        green = data[u + 1],
        blue = data[u + 2]
      if (mars) {
        // Boost small-scale relief, then scatter warm light at the thin atmospheric limb.
        const relief =
          (2 * green - data[u - 3 < 0 ? u + 1 : u - 3] - data[u + 5 >= data.length ? u + 1 : u + 5]) * 0.26
        const warm = 0.063 + lit * 1.034
        red = (red * 1.09 - 14 + relief) * warm + rim * 110
        green = (green * 1.18 - 9 + relief) * warm + rim * 130
        blue = (blue * 1.24 - 9 + relief) * warm + rim * 136
      } else {
        const gain = 0.072 + lit * 1.012
        red = red * gain + rim * (earth ? 65 : 118)
        green = green * gain + rim * (earth ? 135 : 117)
        blue = blue * gain + rim * (earth ? 250 : 118)
        if (earth) {
          green += lit * 14
          blue += lit * 28
        }
      }
      out[k] = red + 3
      out[k + 1] = green + 3
      out[k + 2] = blue + 7
      out[k + 3] = Math.min(255, z * z * r * 220)
    }
  }
  ctx.putImageData(pixels, 0, 0)
}
