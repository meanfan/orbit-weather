// Generate the decorative landscape and drifting density field once at build-authoring time.
// All positions are invented. The foreground is a height field projected in depth order.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'

let seed = 48271
function random() {
  seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
  return seed / 4294967296
}
const samples = Float32Array.from({ length: 512 * 512 }, () => random() * 2 - 1)
function noise(x, y) {
  const i = Math.floor(x),
    j = Math.floor(y)
  const a = x - i,
    b = y - j,
    u = a * a * (3 - 2 * a),
    v = b * b * (3 - 2 * b)
  const n = (j << 9) + i
  return (
    (samples[n & 262143] * (1 - u) + samples[(n + 1) & 262143] * u) * (1 - v) +
    (samples[(n + 512) & 262143] * (1 - u) + samples[(n + 513) & 262143] * u) * v
  )
}
function fbm(x, y, octaves, decay = 0.57, ridges = false) {
  let sum = 0,
    power = 1
  for (let i = 0; i < octaves; i++) {
    let n = noise(x, y)
    sum += power * (ridges ? 0.43 - Math.abs(n) : n)
    power *= decay
    const u = x * 1.69 + y * 1.16
    y = y * 1.69 - x * 1.16 + 89
    x = u - 41
  }
  return sum
}
const sat = (x) => Math.min(1, Math.max(0, x))
function render(name, w, h, paint) {
  const canvas = createCanvas(w, h)
  const ctx = canvas.getContext('2d')
  const image = ctx.createImageData(w, h)
  paint(image.data)
  ctx.putImageData(image, 0, 0)
  writeFileSync('public/maps/' + name + '.webp', canvas.toBuffer('image/webp', 87))
}
const w = 2560
render('horizon', w, 640, (pixels) => {
  let before = new Float32Array(w)
  const limit = new Float32Array(w).fill(640)
  const heights = new Float32Array(w)
  // March away from the viewer. Keep the highest projected point to occlude distant faces.
  for (let j = 0; j < 980; j++) {
    const d = j / 980,
      z = 1.8 * d,
      scale = 1.4 + d
    for (let i = 0; i < w; i++) {
      const x = (i / w - 0.55) * scale * 6
      const edge = Math.abs(i / w - 0.55) * 2
      const erosion = fbm(x * 3, z * 5, 4)
      const folds = fbm(x + erosion * 0.054, z * 2, 9, 0.52, true)
      const terrain = fbm(x * 0.88 - 24, z * 2.6, 8, 0.51)
      const cliffs = Math.tanh((terrain * 0.6 + folds - 0.16) * 4)
      const detail = fbm(x * 17, z * 27, 6, 0.62, true)
      const peak = 85 + folds * 83 + terrain * 32 + cliffs * 21 + detail * 7 + erosion * 4
      heights[i] =
        290 +
        (1 - d) ** 3 * 285 +
        45 * Math.sin(d * 6 * Math.PI + 0.4) -
        d * 37 -
        peak * (0.19 + edge ** 2 * 1.18) * (1 - d * 0.43) +
        24 * Math.sin(x * 0.91 + d * 2) +
        noise(x * 0.29, z * 2) * 26
    }
    let shadow = -1000
    for (let k = 0; k < w; k++) {
      const left = k < w * 0.55
      const i = left ? Math.floor(w * 0.55) - 1 - k : k
      const y = heights[i],
        slope = heights[Math.min(i + 1, w - 1)] - heights[Math.max(i - 1, 0)]
      const dz = j ? before[i] - y : 0
      if (k === Math.floor(w * 0.55)) shadow = -1000
      shadow = Math.max(-y, shadow - 0.22)
      const light = sat(
        ((left ? 1 : -1) * slope * 0.68 - dz * 0.34 + 0.36) / Math.sqrt(1 + slope * slope + dz * dz),
      )
      const direct = light * sat(1 - (shadow + y) * 0.22)
      const height = Math.floor(y)
      if (height >= limit[i]) continue
      const sun = Math.exp(-((i / w - 0.55) ** 2) * 10)
      const fog = (0.05 + 0.95 * d ** 1.7) * (0.65 + 0.55 * sun)
      const tint = 0.32 + 0.56 * direct + 0.19 * light + random() * 0.12
      for (let row = Math.max(0, height); row < limit[i]; row++) {
        const p = (row * w + i) * 4
        const scatter = fog + Math.max(0, row - 230) * 0.00056
        const g = (random() - 0.5) * 6
        pixels[p] = 5 + (1 - fog) * tint * 45 + scatter * 159 + direct * 63 + g
        pixels[p + 1] = 7 + (1 - fog) * tint * 22 + scatter * 63 + direct * 23 + g
        pixels[p + 2] = 17 + (1 - fog) * tint * 18 + scatter * 33 + direct * 13 + g
        pixels[p + 3] = 255
      }
      limit[i] = height
    }
    before.set(heights)
  }
})
render('vapour', 1536, 576, (pixels) => {
  // Domain-warped wisps, optically denser at the base.
  for (let j = 0; j < 576; j++)
    for (let i = 0; i < 1536; i++) {
      const x = i / 195,
        y = j / 120
      const a = fbm(x + 34, y, 6),
        b = fbm(x - 17, y, 6)
      const u = x + 0.45 * a,
        v = y + 0.45 * b
      const c = fbm(u * 1.67, v * 2.37, 8, 0.62)
      const vein = fbm(u * 5 - b * 0.76, v * 6 - a * 0.93, 6, 0.68)
      const density = sat(0.32 + 0.29 * c + 0.12 * vein + 0.17 * b + 0.052 * (y - 2.5))
      const index = (j * 1536 + i) * 4
      const value = 255 * density ** 1.52 * sat(j / 100) * sat((575 - j) / 142)
      pixels[index] = pixels[index + 1] = pixels[index + 2] = 255
      pixels[index + 3] = Math.round(value / 5) * 5
    }
})
// Integrate light through a turbulent cloud bank. Each pass advances through the
// volume and casts sunlight diagonally down to the next slice. Bake scattering
// into an alpha texture so a phone only needs to composite it at runtime.
render('cumulus', 1600, 480, (pixels) => {
  const width = 1600,
    height = 480,
    total = width * height
  const transmission = new Float32Array(total).fill(1)
  const light = new Float32Array(total)
  for (let k = 0; k < 48; k++) {
    const z = k / 48
    for (let j = height - 1; j >= 0; j--)
      for (let i = 0; i < width; i++) {
        const x = i / width,
          y = j / height
        const p = j * width + i
        const u = x * 9,
          v = y * 2.5
        const upper = noise(u * 0.79 + z * 3, v * 0.8 + z)
        const edge = Math.abs(x - 0.54) * 2
        const level = 0.78 - y - 0.28 * edge * edge + 2 * (z - 0.5) ** 2
        const incoming = j < 7 || i < 4 || i > 1595 ? 1 : transmission[p - 7 * width + (x < 0.54 ? 4 : -4)]
        transmission[p] = incoming
        if (level > 0.46) continue
        const warp = noise(u * 2.3 - 0.8 * z, v * 2.4 + z * 3 + 40)
        const detail = fbm(u * 2.6 + warp * 0.32 + z * 0.7, v * 2.6 - z * 0.95, 6, 0.55)
        const depth = sat((0.31 * upper + 0.12 * warp + 0.145 * detail - level) * 3)
        if (depth <= 0) continue
        const opacity = depth * 0.34
        transmission[p] = incoming * (1 - opacity * 1.04)
        const scatter = (0.15 + 0.07 * edge + 0.9 * incoming) * opacity
        light[p] = light[p] * (1 - opacity) + scatter
        const a = p * 4
        pixels[a + 3] = 255 * opacity + pixels[a + 3] * (1 - opacity)
      }
  }
  for (let p = 0; p < total; p++) {
    const a = 4 * p
    const val = (light[p] * 255) / Math.max(1, pixels[a + 3])
    pixels[a] = 6 + val * 207
    pixels[a + 1] = 12 + val * 230
    pixels[a + 2] = 25 + val * 251
  }
})
