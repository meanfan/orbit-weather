import test from 'node:test'
import assert from 'node:assert/strict'
import { levelFor, mipmaps, sample } from '../src/sampling'

function texture(values: number[]) {
  const data = new Uint8ClampedArray(values.flatMap((v) => [v, 0, 255 - v, 255]))
  return { width: 4, height: 2, data }
}

test('bilinear sampling wraps longitude, including negative cloud offsets, but clamps latitude', () => {
  const map = texture([0, 20, 40, 60, 100, 120, 140, 160])
  assert.equal(sample(map, 0.125, 0.25), 0)
  assert.equal(sample(map, 0.25, 0.5), 60)
  assert.equal(sample(map, 0.25, 0.5, 2), 195)
  assert.equal(sample(map, 0.125, -0.1), 0)
  assert.equal(sample(map, 0.125, 1.1), 100)
  for (const u of [-1, 0, 1]) {
    assert.equal(sample(map, u, 0.25), 30)
    assert.ok(Math.abs(sample(map, u - 1e-6, 0.5) - sample(map, u + 1e-6, 0.5)) < 0.001)
  }
})

test('a subpixel checkerboard stays stable as the camera crosses texels', () => {
  const map = texture([0, 255, 0, 255, 255, 0, 255, 0])
  const levels = mipmaps(map)
  assert.equal(mipmaps(map), levels)
  assert.equal(levelFor(levels, 4), map)
  const small = levelFor(levels, 2)
  for (let i = -32; i <= 32; i++) assert.equal(sample(small, i / 32, 0.25), 128)
  assert.equal(levelFor(levels, 0), small)
})
