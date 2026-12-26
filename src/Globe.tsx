import { useEffect, useRef, useState, type PointerEvent, type CSSProperties } from 'react'
import { Crosshair, Rotate3D, Maximize2, MapPin } from 'lucide-react'
import { clamp, identify, planets, wrap, type Place } from './planets'
import { project, pick, type View } from './projection'
import { texture, renderGlobe } from './renderer'

type Props = {
  place: Place
  mode?: 'small' | 'hero' | 'map'
  onPick?: (p: Place) => void
  onExpand?: () => void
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

export function Globe({ place, mode = 'hero', onPick, onExpand }: Props) {
  const { body } = place,
    mini = mode === 'small'
  const [view, setView] = useState(() => initialView(place, mode))
  const [moving, setMoving] = useState(false)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [size, setSize] = useState(0)
  const canvas = useRef<HTMLCanvasElement>(null)
  const drag = useRef<{ startX: number; startY: number; view: View; id: number; dragged: boolean } | null>(
    null,
  )
  const dot = project(place, view)
  const toLeft = dot.x > 0.56 || (dot.x < -0.18 && dot.x > -0.54)
  const crowded = Math.abs(dot.x) > 0.48

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize(Math.round(e.contentRect.width)))
    observer.observe(canvas.current!)
    return () => observer.disconnect()
  }, [])
  useEffect(() => {
    if (!size) return
    let disposed = false,
      frame = 0
    texture(body)
      .then((img) => {
        if (disposed) return
        frame = requestAnimationFrame(() => {
          if (!canvas.current) return
          const dim = moving
            ? Math.min(320, size)
            : Math.min(940, Math.ceil(size * Math.max(1.6, devicePixelRatio)))
          renderGlobe(canvas.current, dim, img, body, view)
        })
      })
      .catch(() => {
        if (!disposed) setFailed(true)
      })
    return () => {
      disposed = true
      cancelAnimationFrame(frame)
    }
  }, [body, view, moving, size, attempt])

  function begin(event: PointerEvent<HTMLCanvasElement>) {
    if (!event.isPrimary || event.button !== 0 || mini) return
    event.currentTarget.setPointerCapture(event.pointerId)
    drag.current = { startX: event.clientX, startY: event.clientY, view, id: event.pointerId, dragged: false }
  }
  function move(event: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    const x = event.clientX - d.startX,
      y = event.clientY - d.startY
    if (!d.dragged && x * x + y * y < 20) return
    d.dragged = true
    setMoving(true)
    const a = (view.tilt * Math.PI) / 180
    const scale = 150 / event.currentTarget.getBoundingClientRect().width
    setView({
      tilt: view.tilt,
      lon: wrap(d.view.lon - (x * Math.cos(a) - y * Math.sin(a)) * scale + 180) - 180,
      lat: clamp(d.view.lat + (y * Math.cos(a) + x * Math.sin(a)) * scale, -90, 90),
    })
  }
  function end(event: PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d || d.id !== event.pointerId) return
    setMoving(false)
    drag.current = null
    if (d.dragged || event.type !== 'pointerup') return
    const box = event.currentTarget.getBoundingClientRect()
    const p = pick(
      ((event.clientX - box.left) * 2) / box.width - 1,
      1 - ((event.clientY - box.top) * 2) / box.height,
      view,
    )
    if (p) onPick?.(identify(body, p))
  }

  return (
    <div className={'globe-area ' + mode + ' ' + body}>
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
        <canvas
          ref={canvas}
          aria-hidden={mini}
          aria-label={planets[body].name + '三维球面，拖动旋转，点击选点'}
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
            重新加载星球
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
                  {place.name}
                </span>
              </div>
            )}
          </div>
        )}
      </div>
      {!mini && (
        <div className="orbit-tools">
          <span>
            <Rotate3D size={16} />
            拖动旋转 · 点击选点
          </span>
          {(dot.z < 0.45 || moving) && (
            <button
              aria-label="回到选中位置"
              title="回到选中位置"
              className="tool-btn"
              onClick={() => setView(initialView(place, mode))}
            >
              <Crosshair />
            </button>
          )}
          {onExpand && (
            <button title="放大选择位置" aria-label="放大选择位置" className="tool-btn" onClick={onExpand}>
              <Maximize2 />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
