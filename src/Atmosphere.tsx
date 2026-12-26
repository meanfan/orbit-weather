import { useEffect, useRef, type CSSProperties } from 'react'
import { planets, type Body } from './planets'
import type { Sky } from './weather'

type Weather = {
  body: Body
  sky: Sky
  day: boolean
  wind: number
  animate: boolean
  twilight: boolean
  forecast?: boolean
}
const density: Record<Sky, number> = {
  sun: 0.27,
  night: 0.19,
  partly: 0.56,
  few: 0.43,
  cloud: 0.78,
  dust: 0.72,
  haze: 0.62,
  wind: 0.72,
  fog: 0.84,
  storm: 0.94,
  rain: 0.77,
  snow: 0.69,
}

export function Atmosphere({ body, sky, day, wind, animate, twilight, forecast = false }: Weather) {
  const layer = useRef<HTMLDivElement>(null)
  const particles = useRef<HTMLCanvasElement>(null)
  const planet = planets[body]
  const sand = body === 'mars'
  const rain = (sky === 'rain' || sky === 'storm') && body === 'earth'
  const snow = sky === 'snow'
  const drift = sky === 'wind' || sky === 'dust' || sky === 'haze'
  const mist = planet.bare ? 0 : density[sky]
  const bank =
    body === 'earth'
      ? sky === 'sun' || sky === 'night'
        ? 0.14
        : mist
      : planet.gas || body === 'venus'
        ? mist * 0.61
        : 0
  const tint = sand ? (day ? '#ff8443' : '#ea6739') : sky === 'storm' ? '#a3a9ff' : planet.color
  useEffect(() => {
    const root = layer.current!
    const canvas = particles.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let width = 0,
      height = 0,
      id = 0,
      start = 0,
      elapsed = 0,
      last = 0,
      visible = true
    const count = Math.ceil((rain ? 380 : snow ? 185 : drift ? 140 : 48) * (forecast ? 0.68 : 1))
    const specks = Array.from({ length: count }, () => ({
      x: Math.random(),
      y: Math.random(),
      scale: 0.23 + 0.77 * Math.random() ** 2,
      phase: Math.random() * 6.28,
    }))
    function draw(t: number) {
      if (!ctx || !width) return
      ctx.clearRect(0, 0, width, height)
      const slope = Math.min(0.65, wind * 0.04 + 0.08)
      const speed = Math.min(2.5, 1 + wind * 0.06)
      ctx.fillStyle = snow ? '#fff' : drift ? tint : '#cee5ff'
      ctx.strokeStyle = rain ? '#b4d7ff' : tint
      for (const s of specks) {
        const a = s.scale,
          pulse = 0.5 + 0.48 * Math.sin(t * (0.8 + a) + s.phase)
        const dist = t * a
        let x = s.x * (width + 40),
          y = s.y * (height + 40)
        if (rain) {
          y += dist * 790
          x -= dist * 790 * slope
        } else if (snow) {
          y += dist * 90
          x += dist * 55 * slope + Math.sin(t * 1.2 + s.phase) * 16
        } else if (drift) {
          x += dist * speed * 48
          y = y * 0.78 + height * 0.22 + Math.sin(t + s.phase) * 13 - dist * 6
        }
        x = (((x % (width + 40)) + width + 40) % (width + 40)) - 20
        y = (((y % (height + 40)) + height + 40) % (height + 40)) - 20
        ctx.globalAlpha =
          Math.max(0, Math.min(1, (height - y + 6) / 95)) *
          a *
          (rain ? (forecast ? 0.59 : 0.36) : snow ? 0.82 : drift ? 0.76 : 0.94) *
          (0.22 + 0.78 * pulse)
        ctx.beginPath()
        if (rain || sky === 'wind') {
          ctx.lineWidth = 0.4 + a * 0.7
          ctx.moveTo(x, y)
          if (rain) ctx.lineTo(x - slope * a * 24, y + a * 24)
          else ctx.lineTo(x + a * 23, y - a * 3)
          ctx.stroke()
        } else {
          ctx.arc(x, y, a * (snow ? 2.6 : 1.5), 0, 2 * Math.PI)
          ctx.fill()
        }
      }
    }
    function tick(now: number) {
      if (now - last >= (rain || snow ? 32 : drift ? 44 : 82)) {
        elapsed += Math.min(125, now - start) * 0.001
        start = last = now
        draw(elapsed)
      }
      id = requestAnimationFrame(tick)
    }
    function sync() {
      cancelAnimationFrame(id)
      if (animate && visible && !document.hidden) id = requestAnimationFrame(tick)
    }
    const obs = new ResizeObserver(() => {
      width = canvas.clientWidth
      height = canvas.clientHeight
      const scale = Math.min(devicePixelRatio, 1.35, 1500 / width)
      canvas.width = Math.round(width * scale)
      canvas.height = Math.round(height * scale)
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      draw(elapsed)
    })
    const view = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting
      sync()
    })
    obs.observe(canvas)
    view.observe(root)
    function parallax(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || event.buttons || !visible) return
      root.style.setProperty('--px', (event.clientX / innerWidth - 0.5) * 28 + 'px')
      root.style.setProperty('--py', (event.clientY / innerHeight - 0.5) * 16 + 'px')
    }
    if (animate && !forecast) window.addEventListener('pointermove', parallax)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(id)
      obs.disconnect()
      view.disconnect()
      window.removeEventListener('pointermove', parallax)
      document.removeEventListener('visibilitychange', sync)
      root.style.removeProperty('--px')
      root.style.removeProperty('--py')
    }
  }, [rain, snow, drift, sky, animate, Math.round(wind), tint, forecast])

  return (
    <div
      ref={layer}
      aria-hidden="true"
      className={
        'weather-world ' +
        body +
        ' ' +
        sky +
        (day ? ' sunlit' : ' night-side') +
        (forecast ? ' forecast-world' : twilight ? ' twilight' : '')
      }
      style={
        {
          '--tint': tint,
          '--mist': mist,
          '--bank': bank,
          '--flow': Math.max(12, 45 - Math.min(wind, 30)) + 's',
        } as CSSProperties
      }
    >
      <div className="high-sky" />
      <div className="airlight" />
      {!planet.bare && (
        <div className="vapour">
          <div />
          <div />
        </div>
      )}
      {bank > 0 && <div className="cloud-bank" />}
      {sky === 'storm' && !forecast && <div className="distant-flash" />}
      {(sand || planet.bare) && <div className="ground" />}
      <canvas ref={particles} />
    </div>
  )
}
