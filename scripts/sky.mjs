// Deterministic multiscale value noise for the decorative sky behind the globe.
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
let seed = 8378137
const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) | 0) >>> 0) / 4294967296
const table = Float32Array.from({ length: 1024 * 1024 }, () => random() * 2 - 1)
function noise(x, y) {
  x += 1024
  y += 1024
  const X = x | 0,
    Y = y | 0,
    t = x - X,
    v = y - Y,
    a = t * t * (3 - 2 * t),
    b = v * v * (3 - 2 * v),
    i = (X + Y * 1024) & 1048575
  return (
    (table[i] * (1 - a) + table[(i + 1) & 1048575] * a) * (1 - b) +
    (table[(i + 1024) & 1048575] * (1 - a) + table[(i + 1025) & 1048575] * a) * b
  )
}
function fbm(x, y, n = 8, d = 0.62) {
  let sum = 0,
    f = 1
  for (let i = 0; i < n; i++) {
    sum += f * noise(x, y)
    f *= d
    const u = x * 1.71 + y * 1.2
    y = y * 1.71 - x * 1.2 + 51
    x = u + 73
  }
  return sum
}
const width = 2560,
  height = 1280,
  sky = createCanvas(width, height),
  ctx = sky.getContext('2d')
const rgba = ctx.createImageData(width, height)
for (let j = 0; j < height; j++)
  for (let i = 0; i < width; i++) {
    const x = i / width,
      y = j / height,
      k = (j * width + i) * 4,
      u = x * 7,
      v = y * 3.5,
      h = fbm(u - 3, v + 8, 5),
      l = fbm(u * 2, v * 2, 5),
      z = y - 1.19 + x * 1.17 + 0.07 * h + 0.045 * l,
      glow = Math.exp(-z * z * 7) * Math.min(1, 0.18 + x * 1.18),
      dust = Math.pow(Math.max(0, 1 + fbm(u * 5 + h, v * 5 - h, 8, 0.74) * 0.52 + l * 0.31), 2),
      vein = fbm(u * 11 + h, v * 11 + h, 6, 0.8),
      m = glow * (0.3 + dust * 0.36 + vein * 0.064) + 0.15 * (1 + h),
      f = Math.exp(-z * z * 64) * (1 + vein * 0.29) * dust * glow,
      grain = (random() - 0.5) * (3 + glow * 6),
      fade = 0.13 + 0.87 * Math.min(1, x * 1.6)
    rgba.data[k] = 7 + fade * (m * 12 + f * 6 + grain)
    rgba.data[k + 1] = 10 + fade * (m * 16 + f * 6 + grain)
    rgba.data[k + 2] = 18 + fade * (m * 25 + f * 7 + grain)
    rgba.data[k + 3] = 255
  }
ctx.putImageData(rgba, 0, 0)
function star(x, y, r, alpha, spike = false) {
  const c = random() < 0.15 ? '255,217,192' : random() < 0.32 ? '187,213,255' : '244,246,255'
  if (r > 1.25) {
    const l = r * (spike ? 14 : 6)
    const g = ctx.createRadialGradient(x, y, 0, x, y, l)
    g.addColorStop(0, 'rgba(' + c + ',' + alpha * 0.58 + ')')
    g.addColorStop(0.21, 'rgba(' + c + ',' + alpha * 0.13 + ')')
    g.addColorStop(1, 'rgba(' + c + ',0)')
    ctx.fillStyle = g
    ctx.fillRect(x - l, y - l, l * 2, l * 2)
  }
  ctx.fillStyle = 'rgba(' + c + ',' + alpha + ')'
  ctx.beginPath()
  ctx.arc(x, y, r, 0, Math.PI * 2)
  ctx.fill()
  if (spike) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(0.14)
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(-r * 0.4, 0)
      ctx.lineTo(0, r * 6)
      ctx.lineTo(r * 0.4, 0)
      ctx.fill()
    }
    ctx.restore()
  }
}
for (let k = 0; k < 13600; k++) {
  const x = random(),
    y = k < 8700 ? random() : 1.19 - 1.17 * x + (random() + random() - 1) * 0.27
  const s = Math.pow(random(), 10)
  star(
    x * width,
    y * height,
    0.34 + random() * 0.46 + s * 1.25,
    (0.12 + random() * 0.62 + s * 0.25) * (0.49 + 0.51 * Math.min(x * 1.8, 1)),
  )
}
for (let [x, y, r] of [
  [0.477, 0.287, 2.8],
  [0.89, 0.426, 2.1],
  [0.559, 0.56, 2],
  [0.708, 0.12, 1.8],
  [0.062, 0.54, 1.65],
  [0.29, 0.157, 1.6],
  [0.948, 0.194, 1.85],
  [0.374, 0.67, 2.1],
])
  star(x * width, y * height, r, 0.98, true)
writeFileSync('public/sky.webp', sky.toBuffer('image/webp', 91))
const logo = await loadImage('public/mark.svg')
for (let dim of [192, 512]) {
  const icon = createCanvas(dim, dim),
    pen = icon.getContext('2d')
  pen.fillStyle = '#0b111f'
  pen.fillRect(0, 0, dim, dim)
  pen.drawImage(logo, dim * 0.13, dim * 0.13, dim * 0.74, dim * 0.74)
  writeFileSync('public/icon-' + dim + '.png', icon.toBuffer('image/png'))
}
