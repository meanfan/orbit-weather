import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { planets, type Body } from './planets'
import type { Sky } from './weather'
import { exposure } from './exposure'
import { WeatherEffects } from './WeatherEffects'

type Weather = {
  body: Body
  sky: Sky
  day: boolean
  wind: number
  animate: boolean
  twilight: boolean
  enhanced: boolean
  temperature: number
}
type Speck = { x: number; y: number; scale: number; phase: number }

// Unmasked light and clouds can be much brighter than the finished landscape.
// Reveal the first scene as a unit. Never hide it again on resume or refresh.
function useFirstScene(ground: boolean, vapour: boolean, clouds: boolean) {
  const [ready, setReady] = useState(false)
  useLayoutEffect(() => {
    if (ready) return
    let active = true
    async function decode(src: string, mask = false) {
      const image = new Image()
      // Match the anonymous CORS request used by CSS masks.
      if (mask) image.crossOrigin = 'anonymous'
      image.src = src
      await image.decode()
    }
    const images = [decode('/sky.webp')]
    if (ground) images.push(decode('/maps/horizon.webp'))
    if (vapour) images.push(decode('/maps/vapour.webp', true))
    if (clouds) images.push(decode('/maps/cumulus.webp'))
    // A missing optional texture should not suppress the rest of the scene.
    Promise.allSettled(images).then(() => {
      if (active) setReady(true)
    })
    return () => {
      active = false
    }
  }, [ready, ground, vapour, clouds])
  return ready
}

const density: Record<Sky, number> = {
  sun: 0.27,
  night: 0.19,
  partly: 0.56,
  few: 0.43,
  cloud: 0.78,
  dust: 0.72,
  sandstorm: 0.96,
  haze: 0.62,
  wind: 0.72,
  fog: 0.84,
  storm: 0.94,
  rain: 0.77,
  snow: 0.69,
}

export function Atmosphere({ body, sky, day, wind, animate, twilight, enhanced, temperature }: Weather) {
  const layer = useRef<HTMLDivElement>(null)
  const particles = useRef<HTMLCanvasElement>(null)
  const field = useRef({ specks: [] as Speck[], elapsed: 0 })
  const planet = planets[body]
  const sand = body === 'mars'
  const rain = (sky === 'rain' || sky === 'storm') && body === 'earth'
  const snow = sky === 'snow'
  const storm = sky === 'sandstorm' || (sand && sky === 'wind')
  const dust = storm || sky === 'dust' || sky === 'haze'
  const { heat, cold, squall } = enhanced
    ? exposure(body, sky, temperature, wind)
    : { heat: 0, cold: 0, squall: 0 }
  const thermal = heat ? 'heat' : cold ? 'cold' : undefined
  const drift = sky === 'wind' || dust || squall > 0
  const mist = planet.bare ? 0 : density[sky]
  const bank =
    body === 'earth'
      ? sky === 'sun' || sky === 'night'
        ? 0.14
        : mist
      : planet.gas || body === 'venus'
        ? mist * 0.61
        : 0
  const tint = storm
    ? '#ffab5e'
    : sand
      ? day
        ? '#ff8443'
        : '#ea6739'
      : sky === 'storm'
        ? '#a3a9ff'
        : planet.color
  const ground = sand || !!planet.bare
  const clouds = bank > 0 && !storm
  const ready = useFirstScene(ground, !planet.bare || storm, clouds)
  useLayoutEffect(() => {
    const root = layer.current!
    const canvas = particles.current!
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    let width = 0,
      height = 0,
      count = 0,
      id = 0,
      last = 0,
      visible = true,
      away = false
    // Depth controls velocity, apparent size and opacity in the same direction.
    // Keep the simulation in viewport space, independent of document scroll.
    const base =
      (rain ? (sky === 'storm' ? 290 : 205) : snow ? 195 : storm ? 295 : drift ? 108 : 57) *
      (1 + squall * 0.36)
    const { specks } = field.current
    function wrap(n: number, size: number) {
      return ((n % size) + size) % size
    }
    function draw(t: number) {
      if (!ctx || !width || !height) return
      ctx.clearRect(0, 0, width, height)
      const slope = Math.min(0.6, wind * 0.035 + 0.055) + squall * 0.28
      const speed = Math.min(2.5, 1 + wind * 0.064)
      const gust = 0.5 + 0.5 * Math.sin(t * 1.7)
      // Vary displacement, not the elapsed-time multiplier, to keep gusts bounded.
      const surge = squall * (Math.sin(t * 2.4) * 35 + Math.sin(t * 4.1) * 9)
      ctx.fillStyle = snow ? '#f5fbff' : dust ? '#ffcd8d' : '#cee5ff'
      ctx.strokeStyle = rain ? '#c3e3ff' : dust ? '#ffc381' : tint
      ctx.lineCap = 'round'
      for (let i = 0; i < count; i++) {
        const s = specks[i]
        const a = s.scale
        const wave = Math.sin(t * (0.8 + a) + s.phase)
        let x = s.x * (width + 80),
          y = s.y * (height + 80)
        if (rain) {
          const drop = t * (260 + a * 650) * (1 + squall * 0.24)
          y += drop
          x -= drop * slope + gust * 13 + surge * a
        } else if (snow) {
          y += t * (18 + 74 * a) + Math.sin(t + s.phase) * 4
          x += t * (12 + 54 * a) * slope + wave * (12 + a * 14) + gust * 6 + surge * a
        } else if (drift) {
          const path = t * (0.25 + a) * speed * (storm ? 164 : 47)
          x += path * (1 + squall * 0.45) + surge * a - (storm ? 42 : 11) * Math.cos(t * 1.7)
          y += wave * (storm ? 29 : 12) - path * 0.09
        }
        x = wrap(x, width + 80) - 40
        y = wrap(y, height + 80) - 40
        ctx.globalAlpha =
          a *
          (rain ? 0.5 : snow ? 0.99 : drift ? 0.7 : 0.94) *
          (rain ? 0.86 + wave * 0.14 : drift ? 0.67 + 0.33 * wave : 0.6 + 0.37 * wave)
        ctx.beginPath()
        if (rain) {
          const length = (5 + a * a * 26) * (1 + squall * gust * 0.64)
          ctx.lineWidth = 0.34 + a * 0.95
          ctx.moveTo(x, y)
          ctx.lineTo(x - slope * length, y + length)
          ctx.stroke()
        } else if ((storm && a > 0.6) || (drift && !dust && !snow)) {
          const length = a * (storm ? 6 + 13 * gust : 25) * (1 + squall * gust)
          ctx.lineWidth = a * 1.25
          ctx.moveTo(x, y)
          ctx.lineTo(x + length, y - length * (0.09 - wave * 0.05))
          ctx.stroke()
        } else {
          const radius = snow ? 0.5 + 2.65 * a * a : a * 1.55
          ctx.arc(x, y, radius, 0, 2 * Math.PI)
          ctx.fill()
          if (snow && a > 0.7) {
            ctx.globalAlpha *= 0.22
            ctx.beginPath()
            ctx.arc(x, y, radius * 1.8, 0, 2 * Math.PI)
            ctx.fill()
          }
        }
      }
    }
    function tick(now: number) {
      if (now - last >= (rain || snow || storm ? 32 : drift ? 44 : 82)) {
        field.current.elapsed += Math.min(100, now - last) * 0.001
        last = now
        draw(field.current.elapsed)
      }
      id = requestAnimationFrame(tick)
    }
    const paint = () => {
      const w = canvas.clientWidth,
        h = canvas.clientHeight
      // WebViews can briefly report zero size while the app is backgrounded.
      if (!w || !h || away || document.hidden) return
      width = w
      height = h
      count = Math.ceil(base * Math.min(3.3, Math.max(0.6, (width * height) / 330000)))
      while (specks.length < count) {
        specks.push({
          x: Math.random(),
          y: Math.random(),
          scale: 0.24 + 0.76 * Math.random() ** 1.65,
          phase: Math.random() * Math.PI * 2,
        })
      }
      const scale = Math.min(devicePixelRatio, 1.5, 1700 / Math.max(width, height, 1))
      // Even a same-size assignment clears the backing store.
      const pixelsX = Math.round(width * scale),
        pixelsY = Math.round(height * scale)
      if (canvas.width !== pixelsX) canvas.width = pixelsX
      if (canvas.height !== pixelsY) canvas.height = pixelsY
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      draw(field.current.elapsed)
    }
    function sync() {
      cancelAnimationFrame(id)
      const suspended = away || document.hidden || !visible
      root.toggleAttribute('data-suspended', suspended)
      if (suspended) return
      paint()
      last = performance.now()
      if (animate) id = requestAnimationFrame(tick)
    }
    function hide() {
      away = true
      sync()
    }
    function show() {
      away = false
      sync()
    }
    const obs = new ResizeObserver(() => {
      if (canvas.clientWidth !== width || canvas.clientHeight !== height) paint()
    })
    const view = new IntersectionObserver(([entry]) => {
      if (visible === entry.isIntersecting) return
      visible = entry.isIntersecting
      sync()
    })
    sync()
    obs.observe(canvas)
    view.observe(root)
    function parallax(event: PointerEvent) {
      if (event.pointerType !== 'mouse' || event.buttons || !visible) return
      root.style.setProperty('--px', (event.clientX / innerWidth - 0.5) * 28 + 'px')
      root.style.setProperty('--py', (event.clientY / innerHeight - 0.5) * 16 + 'px')
    }
    if (animate) window.addEventListener('pointermove', parallax)
    window.addEventListener('pagehide', hide)
    window.addEventListener('pageshow', show)
    canvas.addEventListener('contextrestored', paint)
    document.addEventListener('visibilitychange', sync)
    return () => {
      cancelAnimationFrame(id)
      obs.disconnect()
      view.disconnect()
      window.removeEventListener('pointermove', parallax)
      window.removeEventListener('pagehide', hide)
      window.removeEventListener('pageshow', show)
      canvas.removeEventListener('contextrestored', paint)
      document.removeEventListener('visibilitychange', sync)
      root.style.removeProperty('--px')
      root.style.removeProperty('--py')
    }
  }, [rain, snow, drift, sky, animate, Math.round(wind), tint, dust, storm, squall])

  return (
    <div
      ref={layer}
      data-ready={ready || undefined}
      aria-hidden="true"
      className={
        'weather-world ' +
        body +
        ' ' +
        sky +
        (day ? ' sunlit' : ' night-side') +
        (twilight ? ' twilight' : '') +
        (animate ? '' : ' paused') +
        (storm ? ' blowing-sand' : '') +
        (squall ? ' squall' : '')
      }
      style={
        {
          '--tint': tint,
          '--mist': mist,
          '--bank': bank,
          '--flow': Math.max(12, 45 - Math.min(wind, 30)) / (1 + squall * 1.7) + 's',
          '--thermal': (heat || cold) * (day ? 1 : 0.74),
          '--squall': squall,
        } as CSSProperties
      }
    >
      <div className="high-sky" />
      <div className="airlight" />
      {!planet.bare && !storm && (
        <div className="vapour">
          <div />
          <div />
        </div>
      )}
      {clouds && <div className="cloud-bank" />}
      {sky === 'storm' && <div className="distant-flash" />}
      {ground && <div className="ground" />}
      {storm && (
        <div className="sand-plumes">
          <i />
          <i />
          <i />
        </div>
      )}
      {enhanced && (
        <WeatherEffects thermal={thermal} bare={!!planet.bare} thunder={sky === 'storm'} squall={!!squall} />
      )}
      <canvas ref={particles} />
    </div>
  )
}
