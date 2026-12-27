import { useLocale } from './i18n'
import { useEffect, useRef, useState } from 'react'
import {
  CalendarDays,
  ShieldCheck,
  Thermometer,
  RadioTower,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Droplets,
  Gauge,
  Orbit,
  Sun,
  Wind,
  Weight,
} from 'lucide-react'
import { planets, type Place, clamp } from './planets'
import type { Message } from './messages'
import { dailyTip, type survivalTips } from './survival'
import { temp, speed, compass, type Units, type Forecast, type Hour } from './weather'
import { Symbol } from './Symbol'
import { Globe } from './Globe'

type PanelProps = { data: Forecast; units: Units; place: Place }
const colors = ['#91affc', '#aaaaf0', '#c1addf', '#eba89a', '#ffad78', '#ffc17d']
function Curve({ values, wind, selected }: { values: number[]; wind: boolean; selected: number }) {
  const min = Math.min(...values),
    max = Math.max(...values),
    range = Math.max(0.25, max - min)
  const pts = values.map((v, i) => ({
    x: (i + 0.5) * 100,
    y: 7 + ((max - v) / range) * 46,
    color: wind ? '#89ccf6' : colors[Math.round(((v - min) / range) * 5)],
  }))
  // Cubic Hermite segments, with flat derivatives at local extrema.
  function slope(i: number) {
    const p = pts[i].y,
      a = p - (pts[i - 1]?.y ?? p),
      b = (pts[i + 1]?.y ?? p) - p
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b)
  }
  let d = 'M' + pts[0].x + ' ' + pts[0].y
  pts.slice(1).forEach((p, i) => {
    const prev = pts[i]
    d +=
      ' C' +
      (prev.x + 33.33) +
      ' ' +
      (prev.y + slope(i) / 3) +
      ' ' +
      (p.x - 33.33) +
      ' ' +
      (p.y - slope(i + 1) / 3) +
      ' ' +
      p.x +
      ' ' +
      p.y
  })
  return (
    <div className="curve">
      <svg aria-hidden="true" viewBox={'0 0 ' + pts.length * 100 + ' 64'} preserveAspectRatio="none">
        <defs>
          <linearGradient id="line">
            {pts.map((p, i) => (
              <stop key={i} offset={i / (pts.length - 1)} stopColor={p.color} />
            ))}
          </linearGradient>
          <linearGradient id="fade" x2="0%" y2="100%">
            <stop stopColor="white" stopOpacity=".22" />
            <stop offset="1" stopColor="white" stopOpacity="0" />
          </linearGradient>
          <mask id="area">
            <rect width="100%" height="100%" fill="url(#fade)" />
          </mask>
        </defs>
        <path d={d + ' V64 H50Z'} fill="url(#line)" mask="url(#area)" />
        <path d={d} fill="none" stroke="url(#line)" strokeWidth="2.1" vectorEffect="non-scaling-stroke" />
      </svg>
      {pts.map((p, i) => (
        <i
          key={i}
          className={selected === i ? 'selected' : ''}
          style={{ left: p.x / pts.length + '%', top: (p.y * 100) / 64 + '%', color: p.color }}
        />
      ))}
    </div>
  )
}
export function Hourly({
  data,
  units,
  place,
  selected,
  onSelect,
}: PanelProps & { selected: number; onSelect: (i: number) => void }) {
  const { t, label } = useLocale()
  const [wind, setWind] = useState(false)
  const [pos, setPos] = useState({ start: true, end: false })
  const track = useRef<HTMLDivElement>(null)
  function check() {
    const t = track.current
    if (!t) return
    setPos({ start: t.scrollLeft <= 2, end: t.scrollLeft + t.clientWidth >= t.scrollWidth - 2 })
  }
  useEffect(() => {
    const observer = new ResizeObserver(check)
    observer.observe(track.current!)
    return () => observer.disconnect()
  }, [])
  const previous = useRef(selected)
  useEffect(() => {
    if (!selected && previous.current) track.current?.scrollTo({ left: 0 })
    previous.current = selected
  }, [selected])
  function scroll(dir: number) {
    const t = track.current!
    t.scrollBy({
      left: dir * t.clientWidth,
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  const hours = data.hours
  return (
    <section className="card hourly">
      <div className="card-head">
        <h2>
          <Clock3 />
          {t('24 小时预报')}
        </h2>
        <div className="hour-controls">
          {!planets[place.body].bare && (
            <div className="tabs">
              <button aria-pressed={!wind} onClick={() => setWind(false)}>
                {t('气温')}
              </button>
              <button aria-pressed={wind} onClick={() => setWind(true)}>
                {t('风速')}
              </button>
            </div>
          )}
          <div className="pager">
            <button disabled={pos.start} aria-label={t('向前查看预报')} onClick={() => scroll(-1)}>
              <ChevronLeft />
            </button>
            <button disabled={pos.end} aria-label={t('向后查看预报')} onClick={() => scroll(1)}>
              <ChevronRight />
            </button>
          </div>
        </div>
      </div>
      <div
        className="scroller"
        tabIndex={0}
        aria-label={t('逐时趋势，向右滚动查看更多')}
        ref={track}
        onScroll={check}
      >
        <div className="timeline">
          <div className="hours">
            {hours.map((h, i) => (
              <button
                type="button"
                className="hour"
                data-weather={h.sky}
                data-phase={h.day ? 'day' : 'night'}
                aria-pressed={i === selected}
                onClick={() => onSelect(i === selected ? 0 : i)}
                key={i}
                title={
                  label(h.label) +
                  ' · ' +
                  label(h.desc) +
                  ' · ' +
                  temp(h.temp, units) +
                  ' · ' +
                  speed(h.wind, units) +
                  ' ' +
                  units.speed
                }
              >
                <span>{label(h.label)}</span>
                <span aria-label={label(h.desc)} role="img">
                  <Symbol sky={h.sky} size={32} />
                </span>
                <strong>
                  {wind ? (
                    <>
                      {speed(h.wind, units)}
                      <small>{units.speed}</small>
                    </>
                  ) : (
                    temp(h.temp, units)
                  )}
                </strong>
              </button>
            ))}
          </div>
          <Curve selected={selected} values={hours.map((h) => (wind ? h.wind : h.temp))} wind={wind} />
        </div>
      </div>
    </section>
  )
}

type Tips = ReturnType<typeof survivalTips>

export function Briefing({
  tips,
  hour,
  units,
  surface,
}: {
  tips: Tips
  hour: Hour
  units: Units
  surface: boolean
}) {
  const { t, label } = useLocale()
  return (
    <section className="card briefing" aria-label={t('生存建议')}>
      <div>
        <h2>
          <ShieldCheck />
          {t('生存建议')}
        </h2>
        <small>
          {t('星球殖民')} · {hour.tomorrow && t('明天') + ' '}
          {label(hour.label)}
        </small>
      </div>
      <div>
        <strong>
          <Thermometer />
          {t(surface ? '地表温度' : hour.apparent != null ? '体感' : '气温')}{' '}
          {temp(hour.apparent ?? hour.temp, units)}
        </strong>
        <p>{t(tips.temperature)}</p>
      </div>
      <div>
        <strong>
          <RadioTower />
          {label(hour.desc)}
        </strong>
        <p>{t(tips.weather)}</p>
      </div>
    </section>
  )
}

export function Week({ data, units, place, survival }: PanelProps & { survival: boolean }) {
  const { t, label } = useLocale()
  const [expanded, setExpanded] = useState(-1)
  const lo = Math.min(...data.days.map((d) => d.low)),
    hi = Math.max(...data.days.map((d) => d.high)),
    r = Math.max(0.01, hi - lo)
  return (
    <section className="card week">
      <h2>
        <CalendarDays />
        {t('7 日预报')}
      </h2>
      {data.days.map((d, i) => (
        <div key={i} className="day" data-weather={d.sky}>
          <button onClick={() => setExpanded(expanded === i ? -1 : i)} aria-expanded={i === expanded}>
            <span className="day-label">{label(d.label)}</span>
            <Symbol sky={d.sky} size={26} />
            <span className="dmin">{temp(d.low, units)}</span>
            <div className="range">
              <div style={{ left: ((d.low - lo) / r) * 100 + '%', right: ((hi - d.high) / r) * 100 + '%' }} />
              {i === 0 && <i style={{ left: clamp(((data.temp - lo) / r) * 100, 0, 100) + '%' }} />}
            </div>
            <span>{temp(d.high, units)}</span>
            <ChevronDown size={15} />
          </button>
          {expanded === i && (
            <div className="day-detail">
              <strong>{label(d.desc)}</strong>
              <span>
                {t('温差')} {Math.round((d.high - d.low) * (units.temp === '°F' ? 1.8 : 1))}
                {units.temp}
              </span>
              {!planets[place.body].bare && (
                <span>
                  {t('最大风速')} {speed(d.wind, units)} {units.speed}
                </span>
              )}
              {survival && (
                <div className="day-tip">
                  <ShieldCheck size={15} />
                  {t(dailyTip(place.body, d))}
                </div>
              )}
            </div>
          )}
        </div>
      ))}
    </section>
  )
}

function Dial({ angle, compass = false }: { angle: number; compass?: boolean }) {
  const { t } = useLocale()
  return (
    <svg viewBox="-52 -52 104 104" aria-hidden="true" className="dial">
      {Array.from({ length: 60 }, (_, i) =>
        !compass && i > 22 && i < 38 ? null : (
          <path
            key={i}
            d={i % 5 === 0 ? 'M0 -47 V-38' : 'M0 -47 V-42'}
            stroke={i % 5 === 0 ? '#a9b3c7' : '#515b70'}
            strokeWidth="1.6"
            transform={'rotate(' + i * 6 + ')'}
          />
        ),
      )}
      {compass ? (
        <>
          {(['北', '东', '南', '西'] as const).map((s, i) => (
            <text
              key={s}
              textAnchor="middle"
              x={[0, 31, 0, -31][i]}
              y={[-26, 4, 36, 4][i]}
              fill="#bbbfd0"
              fontSize="10"
            >
              {t(s)}
            </text>
          ))}
          <g transform={'rotate(' + angle + ')'}>
            <path d="M0 -25L5 0L0 -3L-5 0Z" fill="var(--accent)" />
            <path d="M0 25L5 0L0 3L-5 0Z" fill="#b5bace" />
          </g>
        </>
      ) : (
        <>
          <path d="M-27 26 A37 37 0 1 1 27 26" stroke="#47536b" strokeWidth="2.6" fill="none" />
          <path
            d="M0 4V-34"
            transform={'rotate(' + angle + ')'}
            stroke="var(--accent)"
            strokeLinecap="round"
            strokeWidth="3.5"
          />
          <circle r="5" fill="#fed0ad" />
        </>
      )}
    </svg>
  )
}
function Note({ text }: { text?: Message }) {
  const { t } = useLocale()
  return text ? (
    <div className="metric-tip" role="note" aria-label={t('生存建议')}>
      <ShieldCheck size={15} />
      {t(text)}
    </div>
  ) : null
}

export function Metrics({
  data,
  place,
  units,
  currentOnly,
  tips,
}: PanelProps & { currentOnly: boolean; tips?: Tips }) {
  const { t, label, en, planetName } = useLocale()
  const planet = planets[place.body]
  const pressure = place.body === 'venus' ? data.pressure / 1000 : data.pressure
  const gauge =
    place.body === 'mars'
      ? Math.atan((data.pressure - 6) / 3) * 60
      : planet.gas
        ? 0
        : place.body === 'venus'
          ? 0
          : Math.atan((data.pressure - 1010) / 22) * 60
  return (
    <div className={tips ? 'metrics guided' : 'metrics'}>
      {!planet.bare && (
        <>
          <section className="card metric">
            <h2>
              <Wind />
              {currentOnly ? t('当前风速') : t('风速')}
            </h2>
            <div className="reading">
              {speed(data.wind, units)} <span>{units.speed}</span>
            </div>
            <p>
              {label(compass(data.direction))} {Math.round(data.direction) % 360}°
            </p>
            <Dial angle={data.direction} compass />
            <Note text={tips?.wind} />
          </section>
          <section className="card metric">
            <h2>
              <Gauge />
              {currentOnly ? t('当前气压') : t('气压')}
            </h2>
            <div className="reading">
              {+pressure.toFixed(1)} <span>{place.body === 'venus' ? 'bar' : 'hPa'}</span>
            </div>
            <p>{planet.gas ? t('参考气压层') : place.body === 'earth' ? t('地面气压') : t('表面气压')}</p>
            <Dial angle={gauge} />
            <Note text={tips?.pressure} />
          </section>
        </>
      )}
      <section className="card metric">
        {data.humidity != null ? (
          <>
            <h2>
              <Droplets />
              {currentOnly ? t('当前湿度') : t('湿度')}
            </h2>
            <div className="reading">
              {Math.round(data.humidity)} <span>%</span>
            </div>
            <p>{t('相对湿度')}</p>
            <Droplets className="sun-art water" />
            <Note text={tips?.humidity} />
          </>
        ) : (
          <>
            <h2>
              <Sun />
              {t('太阳辐照度')}
            </h2>
            <div className="reading">
              {data.solar} <span>W/m²</span>
            </div>
            <p>{planet.bare ? t('水平面估算') : t('大气顶估算')}</p>
            <Sun className="sun-art" />
            <Note text={tips?.solar} />
          </>
        )}
      </section>
      <section className="card metric">
        <h2>
          <Weight />
          {t('重力加速度')}
        </h2>
        <div className="reading">
          {planet.gravity} <span>m/s²</span>
        </div>
        <p>
          {en
            ? (planet.gravity / 9.81).toFixed(2) + ' × Earth'
            : '地球的 ' + (planet.gravity / 9.81).toFixed(2) + ' 倍'}
        </p>
        <Globe key={place.body} place={place} mode="small" />
        <Note text={tips?.gravity} />
      </section>
      {planet.bare && (
        <section className="card metric bare">
          <h2>
            <Orbit />
            {t('近真空环境')}
          </h2>
          <p>
            {en
              ? (place.body === 'moon' ? 'The Moon' : planetName(place.body)) +
                ' has too little atmosphere for weather. Temperatures are surface estimates. Wind and pressure do not apply.'
              : planet.name + '没有足以形成常规天气的大气层。气温显示为地表温度估算值，风速和气压不适用。'}
          </p>
          <Note text={tips?.vacuum} />
        </section>
      )}
    </div>
  )
}
