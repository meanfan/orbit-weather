import { LanguageProvider, useLocale } from './i18n'
import { useEffect, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { ChevronDown, CircleHelp, Clock3, Info, MapPin, Orbit, Settings, Star } from 'lucide-react'
import { Globe, SolarTime } from './Globe'
import { survivalTips } from './survival'
import { Briefing, Hourly, Metrics, Week } from './Forecast'
import { Symbol } from './Symbol'
import { Popup } from './Popup'
import { usePopupNavigation } from './usePopupNavigation'
import { planets, initial, formatCoords, key, type Place } from './planets'
import { sunlight } from './sun'
import { project } from './projection'
import { temp, clock, type Units } from './weather'
import { useStored, useWeather } from './useWeather'
import type { EarthFix } from './location'
import { useDeviceLocation } from './useDeviceLocation'
import { useKeepAwake } from './useKeepAwake'
import { useSystemBars } from './useSystemBars'
import { Atmosphere } from './Atmosphere'
import './style.css'
import './scene.css'
import './forecast-scene.css'

function App() {
  const { t, en, label, status: sourceName, planetName, placeName } = useLocale()
  const [place, setPlace] = useStored('place', initial)
  // The source fix is only reused while exploring in this session.
  const [fix, setFix] = useState<EarthFix>()
  const [favorites, setFavorites] = useStored<Place[]>('favorites', [])
  const [units, setUnits] = useStored<Units>('units', { temp: '°C', speed: 'm/s' })
  const { modal, setModal, back, nested } = usePopupNavigation()
  const [revision, setRevision] = useState(0)
  const bars = useSystemBars()
  const awake = useKeepAwake()
  const [enhanced, setEnhanced] = useStored('enhanced-weather', false)
  const [survival, setSurvival] = useStored('survival', false)
  const [motion, setMotion] = useStored('motion', true)
  const [reduced, setReduced] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches)
  useEffect(() => {
    const mq = matchMedia('(prefers-reduced-motion: reduce)')
    const update = () => setReduced(mq.matches)
    mq.addEventListener('change', update)
    return () => mq.removeEventListener('change', update)
  }, [])
  const animate = motion && !reduced
  const [preview, setPreview] = useState(0)
  const { data, retry, now } = useWeather(place)
  const { body } = place
  const gps = useDeviceLocation(body, choose)
  useEffect(() => {
    if (modal) gps.cancel()
  }, [modal, gps.cancel])
  useEffect(() => {
    if (!gps.error) return
    const timeout = setTimeout(gps.cancel, 6500)
    return () => clearTimeout(timeout)
  }, [gps.error, gps.cancel])
  const planet = planets[body]
  const favorite = favorites.some((f) => key(f) === key(place))
  const props = { data, place, units }
  const selected = Math.max(
    0,
    data.hours.findIndex((h, i) => i > 0 && Math.abs(h.time - preview) < 1000),
  )
  const hour = data.hours[selected]
  const day = data.days[hour.tomorrow ? 1 : 0]
  const metrics = selected && hour.pressure != null ? { ...data, ...hour } : data
  const tips = survival ? survivalTips(body, hour, metrics) : undefined
  const time = selected ? hour.time : now
  const elevation = project(sunlight(body, time), { ...place, tilt: 0 }).z
  const scene = {
    body,
    enhanced,
    temperature: hour.apparent ?? hour.temp,
    sky: hour.sky,
    day: hour.day,
    twilight: elevation > -0.21 && elevation < 0.16,
    wind: hour.wind,
    animate: animate && !modal,
  }
  function selectHour(i: number) {
    setPreview(i ? data.hours[i].time : 0)
  }
  function pick(p: Place, source?: EarthFix) {
    gps.cancel()
    setFix(source)
    setPreview(0)
    setPlace(p)
  }
  function choose(p: Place, source?: EarthFix) {
    pick(p, source)
    setRevision((n) => n + 1)
    setModal(null)
    window.scrollTo({ top: 0 })
  }
  function openMap() {
    setModal({ type: 'map', point: place, fix })
  }
  useEffect(() => {
    document.title = [t('星际天气'), planetName(body), placeName(place)].join(' · ')
  }, [place, body, t, planetName, placeName])
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (e.key === 'Escape' && !document.querySelector('dialog[open]')) setPreview(0)
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        if (!modal) setModal({ type: 'planets' })
      }
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [modal, setModal])
  const status = sourceName(data.source)
  const summary = temp(hour.temp, units)
  return (
    <SolarTime.Provider value={time}>
      <div className={animate ? 'app' : 'app still'} style={{ '--accent': planet.color } as CSSProperties}>
        <Atmosphere {...scene} />
        <header className="shell">
          <div className="brand">
            <img src="/mark.svg" width="42" height="42" alt="" />
            {t('星际天气')}
          </div>
          <nav>
            <button
              className="switch"
              onClick={() => setModal({ type: 'planets' })}
              title={t('切换星球') + ' (Ctrl / ⌘ + K)'}
            >
              <Orbit size={19} />
              {t('切换星球')}
              <ChevronDown size={15} />
            </button>
            <button
              className={'icon-btn' + (favorite ? ' saved' : '')}
              aria-label={t('收藏地点')}
              title={t('收藏地点')}
              onClick={() => setModal({ type: 'favorites' })}
            >
              <Star fill={favorite ? 'currentColor' : 'none'} />
            </button>
            <button
              className="icon-btn"
              aria-label={t('设置')}
              title={t('设置')}
              onClick={() => setModal({ type: 'settings' })}
            >
              <Settings />
            </button>
          </nav>
        </header>
        <main className="shell">
          <section className="hero">
            <div className="overview">
              <h1>
                {planetName(body)}
                {!en && <span>{body}</span>}
              </h1>
              <div className="where">
                <button onClick={openMap} title={t('选择位置')}>
                  <MapPin size={20} />
                  <span>{placeName(place)}</span>
                  <ChevronDown size={16} />
                </button>
                <span className="coords">{formatCoords(place)}</span>
              </div>
              <div className="current" aria-live="polite">
                <div
                  className={'temperature' + (summary.replace(/°| K/, '').length > 3 ? ' long' : '')}
                  aria-label={summary + (units.temp === 'K' ? '' : units.temp.slice(-1))}
                >
                  <span>{summary.replace(/°| K/, '')}</span>
                  <sup className={units.temp === 'K' ? 'k' : ''}>
                    {units.temp === 'K' ? 'K' : '°'}
                    {units.temp === '°F' && <small>F</small>}
                  </sup>
                </div>
                <div className="conditions">
                  <div>
                    <Symbol sky={hour.sky} size={44} />
                    {label(hour.desc)}
                  </div>
                  <p>
                    {t('最高')} {temp(day.high, units)}
                    <span />
                    {t('最低')} {temp(day.low, units)}
                  </p>
                  {enhanced && hour.apparent != null && (
                    <p className="feels-like">
                      {t('体感')} {temp(hour.apparent, units)}
                    </p>
                  )}
                </div>
              </div>
              <div className="meta">
                <span>
                  <Clock3 size={16} />
                  {selected
                    ? t(hour.tomorrow ? '明天' : '今天') + ' ' + hour.label
                    : label(data.timeLabel) + ' ' + clock(data.hour)}
                </span>
                {selected > 0 && (
                  <button className="back-live" onClick={() => selectHour(0)}>
                    {t('回到现在')}
                  </button>
                )}
                <b />
                <button onClick={() => setModal({ type: 'about' })} title={t('数据来源与计算方式')}>
                  <i className={data.source} />
                  {status}
                  <Info size={14} />
                </button>
              </div>
            </div>
            <div className="planet-stage">
              <div className="trajectory" aria-hidden="true">
                <svg viewBox="0 0 1000 480" fill="none">
                  <defs>
                    <linearGradient id="orbit">
                      <stop stopColor="white" stopOpacity="0" />
                      <stop offset=".25" stopColor="white" stopOpacity=".24" />
                      <stop offset=".72" stopColor="white" stopOpacity=".26" />
                      <stop offset="1" stopColor="white" stopOpacity="0" />
                    </linearGradient>
                  </defs>
                  <path d="M6 453 Q356 132 995 35" stroke="url(#orbit)" strokeWidth=".9" />
                  <circle cx="221" cy="293.6" r="3" fill="#fff" opacity=".8" />
                </svg>
              </div>
              <Globe
                key={body + revision}
                place={place}
                onPick={pick}
                onExpand={openMap}
                gps={gps}
                animate={animate && !modal}
              />
            </div>
          </section>
          <div className="forecast">
            <Hourly key={key(place)} {...props} selected={selected} onSelect={selectHour} />
            {tips && <Briefing tips={tips} hour={hour} units={units} surface={!!planet.bare} />}
            <div className="lower">
              <Week key={key(place)} {...props} survival={survival} />
              <Metrics
                {...props}
                currentOnly={!!selected && hour.pressure == null}
                data={metrics}
                tips={tips}
              />
            </div>
          </div>
          <footer>
            <span>
              {planetName(body)} · {planet.gas ? t('1 bar 参考气压层') : planet.bare ? t('地表温度') : status}
              {body === 'mars' ? ' · ' + t('每火星日约 24 小时 39 分') : ''}
            </span>
            <button onClick={() => setModal({ type: 'about' })}>
              <CircleHelp size={15} />
              {t('数据来源与说明')}
            </button>
          </footer>
        </main>
        {modal && (
          <Popup
            {...{
              modal,
              setModal,
              back,
              nested,
              place,
              fix,
              choose,
              units,
              setUnits,
              motion,
              setMotion,
              bars,
              awake,
              enhanced,
              setEnhanced,
              survival,
              setSurvival,
              favorites,
              setFavorites,
              data,
              retry,
            }}
          />
        )}
      </div>
    </SolarTime.Provider>
  )
}
createRoot(document.getElementById('root')!).render(
  <LanguageProvider>
    <App />
  </LanguageProvider>,
)

if (import.meta.env.MODE !== 'native' && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
