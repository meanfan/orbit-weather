import { useLocale } from './i18n'
import {
  createContext,
  useContext,
  useMemo,
  useLayoutEffect,
  useEffect,
  useRef,
  useState,
  type PointerEvent,
  type CSSProperties,
} from 'react'
import type { useDeviceLocation } from './useDeviceLocation'
import { Eclipse, Crosshair, Rotate3D, Maximize2, MapPin, Navigation } from 'lucide-react'
import { clamp, identify, planets, wrap, type Place } from './planets'
import { project, pick, type View } from './projection'
import { sunlight } from './sun'
import { texture, renderGlobe, lighting } from './renderer'
import { createGlobeGL } from './globeGL'

export const SolarTime = createContext<number>(0)

type Props = {
  place: Place
  animate?: boolean
  mode?: 'small' | 'hero' | 'map'
  onPick?: (p: Place) => void
  onExpand?: () => void
  gps?: ReturnType<typeof useDeviceLocation>
}
function initialView(place: Place, mode: Props['mode']): View {
  const gas = planets[place.body].gas
  if (mode === 'small') return { lat: place.body === 'saturn' ? 13 : 6, lon: place.lon, tilt: gas ? 14 : 8 }
  if (mode === 'map') return { lat: place.lat, lon: place.lon, tilt: 0 }
  return { lat: clamp(place.lat - 6, -82, 82), lon: place.lon - 15, tilt: gas ? 14 : 10 }
}

function Rings({ view, front }: { view: View; front?: boolean }) {
  const inclination = Math.max(0.009, Math.abs(Math.sin((view.lat * Math.PI) / 180)))
  return (
    <svg
      className={'rings' + (front ? ' front' : '')}
      style={{
        transform:
          'rotate(' + -view.tilt + 'deg) scaleY(' + (view.lat < 0 ? -inclination : inclination) + ')',
      }}
      viewBox="-110 -110 220 220"
      aria-hidden="true"
    >
      {Array.from({ length: 58 }, (_, i) => {
        const r = 62 + i * 0.78
        return (
          <ellipse
            key={i}
            cx="0"
            cy="0"
            rx={r}
            ry={r}
            fill="none"
            stroke="#ecd7b4"
            strokeWidth="1"
            opacity={(i > 39 && i < 44 ? 0.05 : i > 44 ? 0.24 : i < 8 ? 0.15 : 0.5) + Math.sin(i * 4) * 0.105}
          />
        )
      })}
    </svg>
  )
}

export function Globe({ place, mode = 'hero', onPick, onExpand, gps, animate = false }: Props) {
  const { t, en, planetName, placeName } = useLocale()
  const { body } = place,
    mini = mode === 'small'
  const [view, setView] = useState(() => initialView(place, mode))
  const time = useContext(SolarTime)
  const sun = useMemo(() => lighting(body, view, time), [body, view, time])
  const [horizon, setHorizon] = useState(false)
  function showHorizon() {
    const { lon } = sunlight(body, time)
    // The two intersections of the terminator with the equator are ±90° away.
    const nearer = lon + (wrap(view.lon - lon) < 180 ? 90 : -90)
    flyTo(horizon ? initialView(place, mode) : { lon: nearer, lat: 0, tilt: view.tilt }, 560)
    setHorizon(!horizon)
  }
  const [image, setImage] = useState<Awaited<ReturnType<typeof texture>>>()
  const velocity = useRef({ x: 0, y: 0, t: 0 })
  const glide = useRef(0)
  const [moving, setMoving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [size, setSize] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const gpu = useRef<ReturnType<typeof createGlobeGL>>(null)
  const [software, setSoftware] = useState(mini)
  const drag = useRef<{ startX: number; startY: number; view: View; id: number; dragged: boolean } | null>(
    null,
  )
  const dot = project(place, view)
  const toLeft = dot.x > 0.56 || (dot.x < -0.18 && dot.x > -0.54)
  const crowded = Math.abs(dot.x) > 0.48

  useEffect(() => {
    if (!animate) {
      cancelAnimationFrame(glide.current)
      if (!drag.current) setMoving(false)
    }
    return () => cancelAnimationFrame(glide.current)
  }, [animate])
  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize(Math.round(e.contentRect.width)))
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [software])
  useEffect(() => {
    let disposed = false
    texture(body, mini)
      .then((img) => {
        if (!disposed) setImage(img)
      })
      .catch(() => {
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
    }
  }, [body, attempt, mini])

  useLayoutEffect(() => {
    const el = canvas.current
    if (!image || !el || software) return
    const fallback = () => {
      // Switching context types replaces the canvas and its pointer capture.
      drag.current = null
      setMoving(false)
      setSoftware(true)
    }
    const renderer = createGlobeGL(el, image, body)
    if (!renderer) return fallback()
    gpu.current = renderer
    el.addEventListener('webglcontextlost', fallback)
    return () => {
      el.removeEventListener('webglcontextlost', fallback)
      renderer.dispose()
      gpu.current = null
    }
  }, [image, body, software])

  const fullSize = Math.min(960, Math.ceil(size * Math.max(1.8, devicePixelRatio)))
  const dim =
    software && moving ? Math.min(352, Math.ceil(size * Math.min(1.35, devicePixelRatio))) : fullSize
  useLayoutEffect(() => {
    if (!dim || !image || !canvas.current) return
    if (gpu.current) gpu.current.draw(dim, view, sun)
    else if (software) renderGlobe(canvas.current, dim, image, body, view, sun)
  }, [image, dim, view, software, body, sun])

  function flyTo(dest: View, duration: number) {
    cancelAnimationFrame(glide.current)
    if (!animate) {
      setView(dest)
      setMoving(false)
      return
    }
    const start = performance.now()
    const delta = wrap(dest.lon - view.lon + 180) - 180
    setMoving(true)
    function step(now: number) {
      const f = 1 - Math.pow(1 - clamp((now - start) / duration, 0, 1), 3)
      setView({
        lon: wrap(view.lon + delta * f + 180) - 180,
        lat: view.lat + (dest.lat - view.lat) * f,
        tilt: view.tilt,
      })
      if (f < 1) glide.current = requestAnimationFrame(step)
      else setMoving(false)
    }
    glide.current = requestAnimationFrame(step)
  }
  function begin(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0 || mini) return
    cancelAnimationFrame(glide.current)
    velocity.current = { x: 0, y: 0, t: event.timeStamp }
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, view, id: event.pointerId, dragged: false }
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const x = event.clientX - d.startX,
      y = event.clientY - d.startY
    if (!d.dragged && x * x + y * y < 20) return
    setHorizon(false)
    d.dragged = true
    setMoving(true)
    const a = (view.tilt * Math.PI) / 180
    const scale = 150 / event.currentTarget.getBoundingClientRect().width
    const next = {
      tilt: view.tilt,
      lon: wrap(d.view.lon - (x * Math.cos(a) - y * Math.sin(a)) * scale + 180) - 180,
      lat: clamp(d.view.lat + (y * Math.cos(a) + x * Math.sin(a)) * scale, -90, 90),
    }
    const v = velocity.current,
      dt = Math.max(10, event.timeStamp - v.t)
    v.x = clamp((wrap(next.lon - view.lon + 180) - 180) / dt, -0.46, 0.46)
    v.y = clamp((next.lat - view.lat) / dt, -0.28, 0.28)
    v.t = event.timeStamp
    setView(next)
  }
  function end(event: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    setMoving(false)
    drag.current = null
    if (event.type !== 'pointerup') return
    if (d.dragged) {
      const v = velocity.current
      if (animate && event.timeStamp - v.t < 75 && Math.hypot(v.x, v.y) > 0.045)
        flyTo({ lon: view.lon + v.x * 96, lat: clamp(view.lat + v.y * 96, -90, 90), tilt: view.tilt }, 320)
      return
    }
    const box = event.currentTarget.getBoundingClientRect()
    const p = pick(
      ((event.clientX - box.left) * 2) / box.width - 1,
      1 - ((event.clientY - box.top) * 2) / box.height,
      view,
    )
    if (p) {
      setHorizon(false)
      onPick?.(identify(body, p))
    }
  }

  return (
    <div
      className={'globe-area ' + mode + ' ' + body}
      style={
        {
          '--azimuth': (Math.atan2(-sun.y, sun.x) * 180) / Math.PI + 'deg',
          '--shine': Math.min(1, Math.sqrt(sun.x * sun.x + sun.y * sun.y) * 1.35),
        } as CSSProperties
      }
    >
      <div
        className="sphere"
        style={
          body === 'saturn' && !mini
            ? ({
                '--ringScale': Math.min(
                  0.72,
                  0.43 / Math.max(0.1, Math.abs(Math.sin((view.lat * Math.PI) / 180))),
                ),
              } as CSSProperties)
            : undefined
        }
      >
        {body === 'saturn' && <Rings view={view} />}
        <div className="atmosphere" />
        {mode === 'hero' && (
          <div className="corona" aria-hidden="true">
            <i />
          </div>
        )}
        <canvas
          key={software ? '2d' : 'webgl'}
          ref={canvas}
          aria-hidden={mini}
          aria-label={
            planetName(body) +
            (en ? ' globe. Drag to rotate, tap to select a point.' : '三维球面，拖动旋转，点击选点')
          }
          onPointerDown={begin}
          onPointerMove={move}
          onPointerUp={end}
          onPointerCancel={end}
          onLostPointerCapture={end}
        />
        {body === 'saturn' && <Rings view={view} front />}
        {failed && !mini && (
          <button
            className="retry"
            onClick={() => {
              setFailed(false)
              setAttempt((n) => n + 1)
            }}
          >
            {t('重新加载星球')}
          </button>
        )}
        {!mini && !failed && dot.z > 0 && (
          <div
            className={'site-dot' + (toLeft ? ' reverse' : '')}
            style={{ left: 50 + dot.x * 50 + '%', top: 50 - dot.y * 50 + '%' }}
          >
            <span className="beacon" />
            {mode === 'hero' && !moving && (
              <div className={'callout' + (dot.y > 0.52 ? ' below' : '') + (crowded ? ' compact' : '')}>
                <svg viewBox="0 0 94 50" preserveAspectRatio="none">
                  <path d="M0 50 L39 1 H94" />
                </svg>
                <span>
                  <MapPin size={14} />
                  <b>{placeName(place)}</b>
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      {gps && (gps.pending || gps.error) && (
        <div className="gps-status" role="status">
          {t(gps.error ?? '定位中…')}
        </div>
      )}
      {!mini && (
        <div className="orbit-tools">
          <span>
            <Rotate3D size={16} />
            {t('拖动旋转 · 点击选点')}
          </span>
          {!horizon && (dot.z < 0.45 || moving) && (
            <button
              aria-label={t('回到选中位置')}
              title={t('回到选中位置')}
              className="tool-btn"
              onClick={() => flyTo(initialView(place, mode), 520)}
            >
              <Crosshair />
            </button>
          )}
          {mode === 'hero' && (
            <button
              className="tool-btn daylight"
              title={horizon ? t('回到选中位置') : t('查看晨昏线')}
              aria-label={horizon ? t('回到选中位置') : t('查看晨昏线')}
              aria-pressed={horizon}
              onClick={showHorizon}
            >
              <Eclipse />
            </button>
          )}
          {gps && (
            <button
              className="tool-btn locate"
              aria-label={t(body === 'earth' ? '使用我的位置' : '从地球定位')}
              title={t(body === 'earth' ? '使用我的位置' : '从地球定位')}
              aria-busy={gps.pending}
              disabled={gps.pending}
              onClick={gps.locate}
            >
              <Navigation size={17} />
            </button>
          )}
          {onExpand && (
            <button
              title={t('放大选择位置')}
              aria-label={t('放大选择位置')}
              className="tool-btn"
              onClick={onExpand}
            >
              <Maximize2 />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
