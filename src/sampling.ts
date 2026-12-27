// Canvas fallback for devices without WebGL2. The bundled equirectangular
// maps are powers of two. Cache their box-filtered levels with the source.
type Level = Pick<ImageData, 'data' | 'width' | 'height'>
const pyramids = new WeakMap<Level, Level[]>()

export function mipmaps(image: Level) {
  const cached = pyramids.get(image)
  if (cached) return cached
  const levels = [image]
  while (image.height > 1) {
    const width = image.width / 2,
      height = image.height / 2
    const data = new Uint8ClampedArray(width * height * 4)
    const src = image.data,
      stride = image.width * 4
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4,
          j = y * 2 * stride + x * 8
        for (let c = 0; c < 3; c++) {
          const k = j + c
          data[i + c] = (src[k] + src[k + 4] + src[k + stride] + src[k + stride + 4]) * 0.25
        }
        data[i + 3] = 255
      }
    }
    image = { width, height, data }
    levels.push(image)
  }
  pyramids.set(levels[0], levels)
  return levels
}

export function levelFor(levels: Level[], maxWidth: number) {
  let i = 0
  while (i + 1 < levels.length && levels[i].width > maxWidth) i++
  return levels[i]
}

// Pixel centers lie at half-texels. Longitude repeats, latitude stops at either pole.
export function sample({ width, height, data }: Level, u: number, v: number, channel = 0) {
  const x = u * width - 0.5,
    y = Math.min(height - 1, Math.max(0, v * height - 0.5))
  const ix = Math.floor(x),
    iy = Math.floor(y)
  const fx = x - ix,
    fy = y - iy
  const left = ix & (width - 1),
    right = (ix + 1) & (width - 1)
  const a = (iy * width + left) * 4 + channel,
    b = (iy * width + right) * 4 + channel
  const row = iy + 1 < height ? width * 4 : 0
  return (data[a] * (1 - fx) + data[b] * fx) * (1 - fy) + (data[a + row] * (1 - fx) + data[b + row] * fx) * fy
}
