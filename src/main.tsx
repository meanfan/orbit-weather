import { useEffect, useState, type CSSProperties } from 'react'
import { createRoot } from 'react-dom/client'
import { ChevronDown, CircleHelp, Clock3, Info, MapPin, Orbit, Settings, Star } from 'lucide-react'
import { Globe } from './Globe'
import { Hourly, Metrics, Week } from './Forecast'
import { Symbol } from './Symbol'
import { Popup, type Modal } from './Popup'
import { planets, initial, formatCoords, key, type Place } from './planets'
import { temp, clock, type Units } from './weather'
import { useStored, useWeather } from './useWeather'
import './style.css'

function App() {
  const [place, setPlace] = useStored('place', initial)
  const [favorites, setFavorites] = useStored<Place[]>('favorites', [])
  const [units, setUnits] = useStored<Units>('units', { temp: '°C', speed: 'm/s' })
  const [modal, setModal] = useState<Modal>(null)
  const [revision, setRevision] = useState(0)
  const { data, retry } = useWeather(place)
  const { body } = place
  const planet = planets[body]
  const favorite = favorites.some((f) => key(f) === key(place))
  const props = { data, place, units }
  function choose(p: Place) {
    setPlace(p)
    setRevision((n) => n + 1)
    setModal(null)
    window.scrollTo({ top: 0 })
  }
  function openMap() {
    setModal({ type: 'map', point: place })
  }
  useEffect(() => {
    document.title = '星际天气 · ' + planet.name + ' · ' + place.name
  }, [place, planet])
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setModal({ type: 'planets' })
      }
    }
    document.addEventListener('keydown', keyboard)
    return () => document.removeEventListener('keydown', keyboard)
  }, [])
  const status = {
    model: '模型估算',
    earth: 'Open-Meteo',
    loading: '正在更新',
    offline: '离线估算',
    cache: '缓存预报',
  }[data.source]
  const summary = temp(data.temp, units)
  return (
    <div className="app" style={{ '--accent': planet.color } as CSSProperties}>
      <div className="sky-bg" />
      <header className="shell">
        <div className="brand">
          <img src="/mark.svg" width="42" height="42" alt="" />
          星际天气
        </div>
        <nav>
          <button
            className="switch"
            onClick={() => setModal({ type: 'planets' })}
            title="切换星球 (Ctrl / ⌘ + K)"
          >
            <Orbit size={19} />
            切换星球
            <ChevronDown size={15} />
          </button>
          <button
            className={'icon-btn' + (favorite ? ' saved' : '')}
            aria-label="收藏地点"
            title="收藏地点"
            onClick={() => setModal({ type: 'favorites' })}
          >
            <Star fill={favorite ? 'currentColor' : 'none'} />
          </button>
          <button
            className="icon-btn"
            aria-label="设置"
            title="设置"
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
              {planet.name}
              <span>{body}</span>
            </h1>
            <div className="where">
              <button onClick={openMap} title="选择位置">
                <MapPin size={20} />
                <span>{place.name}</span>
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
                  <Symbol sky={data.sky} size={44} />
                  {data.desc}
                </div>
                <p>
                  最高 {temp(data.days[0].high, units)}
                  <span />
                  最低 {temp(data.days[0].low, units)}
                </p>
              </div>
            </div>
            <div className="meta">
              <span>
                <Clock3 size={16} />
                {data.timeLabel} {clock(data.hour)}
              </span>
              <b />
              <button onClick={() => setModal({ type: 'about' })} title="数据来源与计算方式">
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
            <Globe key={body + revision} place={place} onPick={setPlace} onExpand={openMap} />
          </div>
        </section>
        <Hourly key={key(place)} {...props} />
        <div className="lower">
          <Week key={key(place)} {...props} />
          <Metrics {...props} />
        </div>
        <footer>
          <span>
            {planet.name} · {planet.gas ? '1 bar 参考气压层' : planet.bare ? '地表温度' : status}
            {body === 'mars' ? ' · 每火星日约 24 小时 39 分' : ''}
          </span>
          <button onClick={() => setModal({ type: 'about' })}>
            <CircleHelp size={15} />
            数据来源与说明
          </button>
        </footer>
      </main>
      {modal && (
        <Popup
          {...{ modal, setModal, place, choose, units, setUnits, favorites, setFavorites, data, retry }}
        />
      )}
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)

if (import.meta.env.MODE !== 'native' && import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}))
}
