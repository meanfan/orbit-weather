import { memo } from 'react'
import './weather-effects.css'

// The ice grows from the window edge. Reuse the same crystal geometry
// across hour changes so the foreground never sparkles at random.
function crystal(x: number, y: number, length: number, angle: number, depth: number): string {
  const dx = Math.cos(angle) * length,
    dy = Math.sin(angle) * length
  let path = 'M' + Math.round(x) + ' ' + Math.round(y) + 'l' + Math.round(dx) + ' ' + Math.round(dy)
  if (depth > 0) {
    for (const fraction of [0.24, 0.49, 0.73]) {
      for (const side of [-1, 1]) {
        path += crystal(
          x + dx * fraction,
          y + dy * fraction,
          length * (0.58 - fraction * 0.4),
          angle + side * 0.96,
          depth - 1,
        )
      }
    }
  }
  return path
}

const Frost = memo(function Frost() {
  return (
    <svg className="frost" width="100%" height="100%">
      {Array.from({ length: 18 }, (_, i) => {
        const left = i % 2 === 0
        return (
          <svg key={i} x={left ? '0%' : '100%'} y={i * 6 + '%'} overflow="visible">
            <path
              transform={left ? undefined : 'scale(-1 1)'}
              d={crystal(-8, 0, 38 + 31 * Math.cos(i * 2.4), Math.sin(i * 4) * 0.95, 3)}
            />
          </svg>
        )
      })}
    </svg>
  )
})

export function WeatherEffects({
  thermal,
  bare,
  thunder,
  squall,
}: {
  thermal: 'heat' | 'cold' | undefined
  bare: boolean
  thunder: boolean
  squall: boolean
}) {
  return (
    <>
      {thermal && (
        <div className={'thermal ' + thermal}>
          {!bare && <div className="thermal-mist" />}
          {thermal === 'cold' && !bare && <Frost />}
        </div>
      )}
      {squall && <div className="gust-front" />}
      {thunder && (
        <div className="storm-light">
          <svg viewBox="0 0 300 430" fill="none" stroke="currentColor" strokeLinejoin="round">
            <path
              strokeWidth="2"
              d="M196 0l-14 50 8 14-39 54 9-2-22 23 2 21-38 53 22-8-25 28-7 29-18 19-3 32-31 49 13-4-28 72"
            />
            <path d="M182 50l-24 15-7 21-26 10-21 30m36 34 21 33-3 31 15 9 9 32 29 8 21 31m-140-42-23 11-14 25-35 12" />
          </svg>
        </div>
      )}
    </>
  )
}
