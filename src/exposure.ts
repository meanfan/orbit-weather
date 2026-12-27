import { clamp, type Body } from './planets'
import type { Sky } from './weather'

// Visual intensities only. Temperatures are Celsius and wind is in m/s,
// independent of the units selected for the readouts.
export function exposure(body: Body, sky: Sky, temperature: number, wind: number) {
  const sand = sky === 'sandstorm' || (body === 'mars' && sky === 'wind')
  const squall = Math.max(sky === 'storm' || sand ? 0.78 : 0, clamp((wind - 9) / 14, 0, 1))
  return {
    heat: clamp((temperature - 26) / 14, 0, 1),
    cold: clamp((10 - temperature) / 28, 0, 1),
    squall,
  }
}
