import { mapLocation, type EarthFix } from './location'
import { useDeviceLocation } from './useDeviceLocation'
import type { useKeepAwake } from './useKeepAwake'
import { useLocale } from './i18n'
import { matchesPlace } from './placeNames'
import { meteo, geocodeURL } from './meteo'
import { useEffect, useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Crosshair,
  Info,
  LocateFixed,
  Minus,
  Plus,
  RefreshCw,
  Search,
  Star,
  Trash2,
  X,
} from 'lucide-react'
import { Globe } from './Globe'
import { bodies, formatCoords, identify, key, planets, sites, type Body, type Place } from './planets'
import type { Forecast, Units } from './weather'
import appLicense from '../LICENSE?raw'
import './popup.css'

const notices = import.meta.glob<string>('../LICENSES/*.txt', {
  query: '?raw',
  import: 'default',
  eager: true,
})

export type Modal =
  | { type: 'planets' | 'favorites' | 'settings' | 'about' }
  | { type: 'map'; point: Place; fix?: EarthFix }
  | null
type Props = {
  modal: NonNullable<Modal>
  setModal: (m: Modal) => void
  place: Place
  fix?: EarthFix
  choose: (p: Place, fix?: EarthFix) => void
  bars?: { hidden: boolean; setHidden: (hidden: boolean) => void }
  awake: ReturnType<typeof useKeepAwake>
  enhanced: boolean
  setEnhanced: (enabled: boolean) => void
  survival: boolean
  setSurvival: (enabled: boolean) => void
  motion: boolean
  setMotion: (m: boolean) => void
  units: Units
  setUnits: (u: Units) => void
  favorites: Place[]
  setFavorites: (s: Place[]) => void
  data: Forecast
  retry: () => void
}

const labels = {
  planets: '切换星球',
  map: '选择位置',
  settings: '设置',
  favorites: '收藏地点',
  about: '数据来源与说明',
} as const

export function Popup(props: Props) {
  const { t } = useLocale()
  const { modal, setModal, place, choose } = props
  const dialog = useRef<HTMLDialogElement>(null)
  const content = useRef<HTMLDivElement>(null)
  const open = (p: Place, fix?: EarthFix) => setModal({ type: 'map', point: p, fix })
  useEffect(() => {
    const el = dialog.current!
    el.showModal()
    const old = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      el.close()
      document.body.style.overflow = old
    }
  }, [])
  useEffect(() => {
    const container = content.current!
    container.scrollTop = 0
    if (modal.type === 'planets' && matchMedia('(pointer:fine)').matches)
      container.querySelector('input')?.focus()
    else dialog.current?.focus({ preventScroll: true })
  }, [modal.type])
  const body = modal.type === 'map' ? modal.point.body : place.body
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => {
        e.preventDefault()
        setModal(null)
      }}
      aria-labelledby="modal-title"
      style={{ '--accent': planets[body].color } as CSSProperties}
      className={'popup ' + modal.type + '-popup'}
      onClick={(e) => {
        if (e.target === dialog.current) setModal(null)
      }}
    >
      <div className="pop-frame">
        <div className="pop-title">
          {modal.type === 'map' && (
            <button
              className="square"
              aria-label={t('返回星球列表')}
              onClick={() => setModal({ type: 'planets' })}
            >
              <ArrowLeft />
            </button>
          )}
          <h2 id="modal-title">{t(labels[modal.type])}</h2>
          <button className="square" aria-label={t('关闭')} onClick={() => setModal(null)}>
            <X />
          </button>
        </div>
        <div className="pop-content" ref={content}>
          {modal.type === 'planets' && <Planets place={place} open={open} fix={props.fix} />}
          {modal.type === 'map' && <Location initial={modal.point} initialFix={modal.fix} choose={choose} />}
          {modal.type === 'favorites' && <Favorites {...props} />}
          {modal.type === 'settings' && <SettingsPage {...props} />}
          {modal.type === 'about' && <Sources {...props} />}
        </div>
      </div>
    </dialog>
  )
}

function SearchBox({
  query,
  setQuery,
  placeholder,
}: {
  query: string
  setQuery: (s: string) => void
  placeholder: string
}) {
  const { t } = useLocale()
  return (
    <div className="search-box">
      <Search size={18} />
      <input
        type="search"
        placeholder={placeholder}
        aria-label={placeholder}
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query && (
        <button type="button" onClick={() => setQuery('')} aria-label={t('清除搜索')}>
          <X size={17} />
        </button>
      )}
    </div>
  )
}

type Results = { query: string; language: string; list: Place[]; offline?: boolean }
function useSearch(query: string, earthOnly = false) {
  const { en, placeName } = useLocale()
  const language = en ? 'en' : 'zh'
  const [result, setResult] = useState<Results>()
  useEffect(() => {
    if (!query) return
    const abort = new AbortController()
    const timer = setTimeout(async () => {
      const words = query.replace(/市$/, '')
      try {
        const json = (await meteo(
          '/api/cities?' + new URLSearchParams({ name: words, language }),
          geocodeURL(words, language),
          abort.signal,
        )) as { results?: { name: string; latitude: number; longitude: number }[] }
        const list = (json.results ?? []).map((r) => ({
          name: r.name,
          lat: r.latitude,
          lon: r.longitude,
          body: 'earth' as Body,
        }))
        if (!abort.signal.aborted) setResult({ query, language, list })
      } catch {
        if (!abort.signal.aborted) setResult({ query, language, list: [], offline: true })
      }
    }, 380)
    const deadline = setTimeout(() => {
      abort.abort()
      setResult((r) =>
        r?.query === query && r.language === language ? r : { query, language, list: [], offline: true },
      )
    }, 8500)
    return () => {
      clearTimeout(timer)
      clearTimeout(deadline)
      abort.abort()
    }
  }, [query, language])
  const local = (earthOnly ? sites('earth') : bodies.flatMap(sites)).filter((p) => matchesPlace(p, query))
  const list = [...local]
  const current = result?.query === query && result.language === language
  if (current)
    for (const match of result.list) {
      if (
        !list.some(
          (p) =>
            key(p) === key(match) ||
            (placeName(p) === placeName(match) && Math.hypot(p.lat - match.lat, p.lon - match.lon) < 0.25),
        )
      )
        list.push(match)
    }
  return { list, loading: !current, offline: current && result.offline }
}

function Matches({
  query,
  open,
  earthOnly = false,
  hasMatch = false,
}: {
  query: string
  open: (p: Place) => void
  earthOnly?: boolean
  hasMatch?: boolean
}) {
  const { t } = useLocale()
  const { list, loading, offline } = useSearch(query, earthOnly)
  if (!list.length)
    return hasMatch ? null : (
      <p className="empty" role="status">
        {loading
          ? t('搜索中…')
          : offline
            ? t('暂时无法联网搜索，请尝试常用城市或在地球上选点。')
            : t('未找到匹配地点，请更换关键词。')}
      </p>
    )
  return (
    <div className="matches">
      {list.map((p) => (
        <PlaceRow key={key(p)} place={p} onClick={() => open(p)} />
      ))}
    </div>
  )
}
function PlaceRow({ place, onClick }: { place: Place; onClick: () => void }) {
  const { placeName, planetName } = useLocale()
  return (
    <button type="button" className="place-row" onClick={onClick}>
      <Globe place={place} mode="small" />
      <span>
        {placeName(place)}
        <small>
          {planetName(place.body)} · {formatCoords(place)}
        </small>
      </span>
      <ChevronRight size={17} />
    </button>
  )
}

function Planets({ place, open, fix }: { place: Place; open: Props['choose']; fix?: EarthFix }) {
  const [text, setText] = useState('')
  const { en, t, planetName } = useLocale()
  const query = text.trim().toLowerCase()
  const filtered = bodies.filter(
    (body) => !query || body.includes(query) || planets[body].name.includes(query),
  )
  return (
    <>
      <SearchBox query={text} setQuery={setText} placeholder={t('搜索星球、地标或地球城市')} />
      {!!filtered.length && (
        <div className="planet-grid">
          {filtered.map((body) => {
            const selected = body === place.body
            const p = selected ? place : fix ? mapLocation(body, fix) : sites(body)[0]
            return (
              <button
                className={'planet-tile ' + (selected ? 'selected' : '')}
                key={body}
                onClick={() => open(p, fix)}
                aria-label={planetName(body)}
              >
                {selected && <Check size={17} />}
                <Globe place={p} mode="small" />
                <span>
                  {planetName(body)}
                  {!en && <small>{body}</small>}
                </span>
              </button>
            )
          })}
        </div>
      )}
      {query && <Matches query={query} open={open} hasMatch={!!filtered.length} />}
    </>
  )
}

function Location({
  initial,
  initialFix,
  choose,
}: {
  initial: Place
  initialFix?: EarthFix
  choose: Props['choose']
}) {
  const { en, t, planetName, placeName } = useLocale()
  const { body } = initial,
    info = planets[body]
  const [point, setPoint] = useState(initial)
  const [values, setValues] = useState([String(+initial.lat.toFixed(4)), String(+initial.lon.toFixed(4))])
  const [zoom, setZoom] = useState(1)
  const [view, setView] = useState(0)
  const [text, setText] = useState('')
  const [fix, setFix] = useState(initialFix)
  const gps = useDeviceLocation(body, (p, source) => change(p, true, source))
  function change(p: Place, recenter = false, source?: EarthFix) {
    gps.cancel()
    setFix(source)
    setPoint(p)
    setValues([String(p.lat), String(p.lon)])
    setText('')
    if (recenter) setView((n) => n + 1)
  }
  const valid = (a: string, b: number) => a.trim() !== '' && Number.isFinite(+a) && Math.abs(+a) <= b
  const ok = valid(values[0], 90) && valid(values[1], 180)
  function input(i: number, s: string) {
    gps.cancel()
    setFix(undefined)
    const arr = [...values]
    arr[i] = s
    setValues(arr)
    if (valid(arr[0], 90) && valid(arr[1], 180)) {
      setPoint(identify(body, { lat: +arr[0], lon: +arr[1] }))
      setView((n) => n + 1)
    }
  }
  return (
    <div className="location">
      <div className="map-stage" style={{ '--zoom': zoom } as CSSProperties}>
        <Globe key={view} place={point} mode="map" onPick={(p) => change(p)} />
        <div className="zoom-tools">
          <button
            className="square"
            aria-label={t('放大')}
            disabled={zoom >= 3}
            onClick={() => setZoom(zoom + 0.5)}
          >
            <Plus />
          </button>
          <button
            className="square"
            aria-label={t('缩小')}
            disabled={zoom <= 1}
            onClick={() => setZoom(zoom - 0.5)}
          >
            <Minus />
          </button>
          <button
            className="square"
            aria-label={t('复位视角')}
            onClick={() => {
              setZoom(1)
              setView((n) => n + 1)
            }}
          >
            <Crosshair />
          </button>
        </div>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (ok && !text.trim() && !gps.pending) choose(point, fix)
        }}
      >
        <div className="target">
          <div>
            {planetName(body)} {!en && <small>{body}</small>}
          </div>
          <strong>{placeName(point)}</strong>
        </div>
        <div className="coords-entry">
          {(['纬度', '经度'] as const).map((label, i) => (
            <label key={t(label)}>
              {t(label)}
              <span>
                <input
                  aria-label={t(label)}
                  type="number"
                  inputMode="decimal"
                  required
                  min={i ? -180 : -90}
                  max={i ? 180 : 90}
                  step="any"
                  value={values[i]}
                  onChange={(e) => input(i, e.target.value)}
                />
                °
              </span>
            </label>
          ))}
        </div>
        <p className={ok ? 'helper' : 'err'}>
          {ok
            ? info.gas
              ? t('东经、北纬为正 · 1 bar 参考气压层')
              : t('北纬、东经为正，南纬、西经为负')
            : t('纬度范围 ±90°，经度范围 ±180°')}
        </p>
        <div className="location-actions">
          {body === 'earth' && (
            <SearchBox
              query={text}
              setQuery={(value) => {
                gps.cancel()
                setText(value)
              }}
              placeholder={t('搜索城市')}
            />
          )}
          <button
            type="button"
            className="locate-action"
            disabled={gps.pending}
            aria-busy={gps.pending}
            onClick={gps.locate}
          >
            <LocateFixed size={17} />
            {t(body === 'earth' ? '使用我的位置' : '从地球定位')}
          </button>
        </div>
        <div role="status">
          {gps.pending || gps.error ? (
            <p className={gps.error ? 'err' : 'helper'}>{t(gps.error ?? '定位中…')}</p>
          ) : (
            body !== 'earth' && (
              <p className="helper mapping-note">
                {fix && (
                  <span>
                    {t('地球坐标')} · {formatCoords(fix)}
                  </span>
                )}
                {t('保留地球纬度，经度按定位时的太阳时换算。')}
              </p>
            )
          )}
        </div>
        {text.trim() ? (
          <div className="city-results">
            <Matches query={text.trim()} open={(p) => change(p, true)} earthOnly />
          </div>
        ) : (
          <>
            <h3>{body === 'earth' ? t('常用城市') : t('推荐位置')}</h3>
            <div className="places">
              {sites(body)
                .slice(0, body === 'earth' ? 6 : 9)
                .map((p) => (
                  <button
                    type="button"
                    key={p.name}
                    aria-pressed={key(p) === key(point)}
                    onClick={() => change(p, true)}
                  >
                    {placeName(p)}
                  </button>
                ))}
            </div>
          </>
        )}
        <button type="submit" disabled={!ok || !!text.trim() || gps.pending} className="primary">
          {t('查看天气')}
          <ChevronRight size={17} />
        </button>
      </form>
    </div>
  )
}

function Favorites({ place, choose, favorites, setFavorites }: Props) {
  const { t, placeName, planetName } = useLocale()
  const saved = favorites.some((p) => key(p) === key(place))
  const remove = (p: Place) => setFavorites(favorites.filter((f) => key(f) !== key(p)))
  return (
    <>
      <div className="fav-tile">
        <Globe mode="small" place={place} />
        <div>
          {placeName(place)}
          <small>
            {planetName(place.body)} · {t('当前位置')}
          </small>
        </div>
        <button
          className="save-btn"
          onClick={() => (saved ? remove(place) : setFavorites([place, ...favorites]))}
        >
          <Star size={15} fill={saved ? 'currentColor' : 'none'} />
          {saved ? t('已收藏') : t('收藏')}
        </button>
      </div>
      {favorites.length === 0 ? (
        <p className="empty">{t('收藏地点后，可在这里快速切换。')}</p>
      ) : (
        <div className="fav-list">
          {favorites.map((p) => (
            <div key={key(p)}>
              <PlaceRow place={p} onClick={() => choose(p)} />
              <button
                className="square delete"
                aria-label={t('移除') + placeName(p)}
                onClick={() => remove(p)}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </div>
      )}
    </>
  )
}
function SettingSwitch({
  title,
  hint,
  checked,
  toggle,
  disabled,
}: {
  title: string
  hint: string
  checked: boolean
  toggle: () => void
  disabled?: boolean
}) {
  const description = useId()
  return (
    <button
      className="pref setting-switch"
      aria-describedby={description}
      role="switch"
      aria-label={title}
      aria-checked={checked}
      disabled={disabled}
      onClick={toggle}
    >
      <span>
        {title}
        <small id={description}>{hint}</small>
      </span>
      <i aria-hidden="true" />
    </button>
  )
}

function SettingsPage({
  bars,
  units,
  setUnits,
  setModal,
  motion,
  setMotion,
  awake,
  enhanced,
  setEnhanced,
  survival,
  setSurvival,
}: Props) {
  const { t, preference, setLanguage } = useLocale()
  return (
    <>
      <div className="pref language">
        <span>{t('语言')}</span>
        <div className="tabs" role="group" aria-label={t('语言')}>
          {(['system', 'zh-CN', 'en'] as const).map((option) => (
            <button
              key={option}
              lang={option === 'system' ? undefined : option}
              aria-pressed={preference === option}
              onClick={() => setLanguage(option)}
            >
              {option === 'system' ? t('自动') : option === 'en' ? 'English' : '中文'}
            </button>
          ))}
        </div>
      </div>
      {(['temp', 'speed'] as const).map((field) => (
        <div className="pref" key={field}>
          {field === 'temp' ? t('温度单位') : t('风速单位')}
          <div className="tabs">
            {(field === 'temp' ? ['°C', '°F', 'K'] : ['m/s', 'km/h']).map((u) => (
              <button
                key={u}
                aria-pressed={units[field] === u}
                onClick={() => setUnits({ ...units, [field]: u })}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
      ))}
      <div className="pref">
        {t('动态效果')}
        <div className="tabs">
          <button aria-pressed={motion} onClick={() => setMotion(true)}>
            {t('跟随系统')}
          </button>
          <button aria-pressed={!motion} onClick={() => setMotion(false)}>
            {t('静态')}
          </button>
        </div>
      </div>
      <SettingSwitch
        title={t('效果增强')}
        hint={t('根据温度和风力增强热浪、霜花与风暴。')}
        checked={enhanced}
        toggle={() => setEnhanced(!enhanced)}
      />
      <SettingSwitch
        title={t('生存建议')}
        hint={t('以星球殖民为背景，提供基地作业提示。仅供娱乐。')}
        checked={survival}
        toggle={() => setSurvival(!survival)}
      />
      {awake && (
        <SettingSwitch
          title={t('屏幕常亮')}
          hint={t(
            !awake.supported
              ? '当前浏览器不支持屏幕常亮。'
              : awake.failed
                ? '系统未能保持常亮，请检查省电设置后重试。'
                : '仅在前台保持亮屏，会增加耗电。',
          )}
          checked={awake.enabled}
          toggle={awake.toggle}
          disabled={!awake.supported}
        />
      )}
      {bars && (
        <div className="pref">
          {t('系统栏')}
          <div className="tabs">
            <button aria-pressed={!bars.hidden} onClick={() => bars.setHidden(false)}>
              {t('透明显示')}
            </button>
            <button aria-pressed={bars.hidden} onClick={() => bars.setHidden(true)}>
              {t('全屏隐藏')}
            </button>
          </div>
        </div>
      )}
      {bars?.hidden && <p className="helper">{t('从屏幕边缘向内滑动，可临时显示状态栏和导航栏。')}</p>}
      <button className="pref" onClick={() => setModal({ type: 'about' })}>
        <Info size={17} />
        {t('数据来源与说明')}
        <ChevronRight size={16} />
      </button>
      <p className="helper">{t('设置、收藏与上次选择的位置保存在当前设备。')}</p>
    </>
  )
}
function Link({ url, children }: { url: string; children: ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  )
}
function Sources({ data, place, retry }: Props) {
  const { en, t, planetName, status } = useLocale()
  const earth = place.body === 'earth'
  return (
    <div className="sources">
      <h3>
        {planetName(place.body)} · {status(data.source)}
      </h3>
      {earth && (
        <>
          {en ? (
            <p>
              <Link url="https://open-meteo.com/">Open-Meteo</Link> provides Earth forecasts and city search,
              with place names from GeoNames. Forecasts use the grid near your coordinates and refresh every
              15 minutes. Offline, the app uses a forecast less than an hour old or a simple climate estimate.
            </p>
          ) : (
            <p>
              地球天气与城市搜索由 <Link url="https://open-meteo.com/">Open-Meteo</Link> 提供，地名来自
              GeoNames。气温为气象模型在所选坐标附近的网格预报，每 15
              分钟刷新。网络中断时优先使用一小时内的缓存，否则显示简化的气候估算。
            </p>
          )}
          {['earth', 'cache'].includes(data.source) && (
            <p>
              {t('预报时次（UTC）')} {new Date(data.stamp).toISOString().slice(0, 16).replace('T', ' ')}
            </p>
          )}
          <button className="save-btn" disabled={data.source === 'loading'} onClick={retry}>
            <RefreshCw size={14} />
            {t('刷新地球天气')}
          </button>
        </>
      )}
      {en ? (
        <p>
          Conditions beyond Earth are educational estimates based on{' '}
          <Link url="https://nssdc.gsfc.nasa.gov/planetary/factsheet/">NASA planetary data</Link>, latitude,
          sunlight and simplified cycles. The hourly and daily models are uncalibrated and unsuitable for
          mission planning.
        </p>
      ) : (
        <p>
          地外天气为教学演示，基于{' '}
          <Link url="https://nssdc.gsfc.nasa.gov/planetary/factsheet/">NASA 行星参数</Link>
          ，结合纬度、日照与简化的周期变化估算。逐时和七日数值未经观测校准，不能用于任务规划。
        </p>
      )}
      {en ? (
        <p>
          Mars uses local mean solar time from{' '}
          <Link url="https://www.giss.nasa.gov/tools/mars24/help/algorithm.html">Mars24</Link>. Each Martian
          day (sol) has 24 Martian hours. The sol number identifies the day. Other worlds beyond Earth use UTC
          and Earth hours.
        </p>
      ) : (
        <p>
          火星采用 <Link url="https://www.giss.nasa.gov/tools/mars24/help/algorithm.html">Mars24</Link>{' '}
          的当地平太阳时。一个火星日分成 24 个火星小时，Sol 为火星日编号。其余地外天体以 UTC 和地球小时计时。
        </p>
      )}
      {en ? (
        <p>
          Jupiter, Saturn, Uranus and Neptune use the 1 bar reference level. Their cloud bands and storms
          drift. The Moon and Mercury show surface temperatures.
        </p>
      ) : (
        <p>木星、土星、天王星与海王星取 1 bar 参考气压层，云带与风暴会漂移。月球和水星显示地表温度。</p>
      )}
      <h3>{t('光影与天气场景')}</h3>
      {en ? (
        <p>
          Astronomy Engine calculates the Sun’s position from the time, orbit and rotation of each world.
          Dragging or scrolling only changes your view. Select “Show day–night boundary” below the globe to
          see the dividing line, then select it again to return.
        </p>
      ) : (
        <p>
          应用使用 Astronomy Engine
          根据时间、天体轨道和自转轴计算太阳直射点。拖动星球或滚动列表只改变视野。点击球面下方的「查看晨昏线」可转向昼夜分界，再点一次回到选中位置。
        </p>
      )}
      {en ? (
        <p>
          Select an hour to preview the light and weather at that time. Choose “Back to now” to return.
          Weather effects run behind the full forecast. Lighting assumes a sphere without terrain shadows or
          atmospheric refraction. Clouds, lights and terrain are illustrative.
        </p>
      ) : (
        <p>
          点选预报时刻可预览当时的光照和天气，点「回到现在」恢复当前时间。天气效果在整个预报列表的背景中呈现。球面按理想球体计算，未考虑局部地形遮挡和大气折射。云层、灯光和地貌为示意。
        </p>
      )}
      <h3>{t('地图与隐私')}</h3>
      {en ? (
        <p>
          Approximate place names and boundaries come from{' '}
          <Link url="https://www.naturalearthdata.com/">Natural Earth</Link>. Textures from{' '}
          <Link url="https://www.solarsystemscope.com/textures/">Solar System Scope</Link> are adapted for
          projection and lighting under{' '}
          <Link url="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Link>. Search terms and
          coordinates for Earth forecasts go to Open-Meteo. The app requests device location only when you tap
          a location button. On other worlds, the app keeps your latitude and adjusts longitude to match local
          solar time when you locate. This mapping runs on your device. It stays fixed as you preview the
          forecast.
        </p>
      ) : (
        <p>
          地球点选地名参考 <Link url="https://www.naturalearthdata.com/">Natural Earth</Link>{' '}
          的简化地名和边界，仅作大致定位。星球贴图来自{' '}
          <Link url="https://www.solarsystemscope.com/textures/">Solar System Scope</Link>，按{' '}
          <Link url="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</Link>{' '}
          授权，已进行球面投影和光照处理。搜索词、地球天气查询坐标会发送至
          Open-Meteo。仅在点击定位按钮时获取一次设备位置。其他星球在本机保留地球纬度，按定位时的当地太阳时换算经度。切换预报时段不会移动选点。
        </p>
      )}
      <section className="licenses">
        <h3>{t('许可证')}</h3>
        <details>
          <summary lang="en">{appLicense.split('\n', 1)[0]}</summary>
          <pre lang="en">{appLicense}</pre>
        </details>
        <details>
          <summary>{t('第三方许可声明')}</summary>
          {Object.entries(notices).map(([path, text]) => (
            <details key={path}>
              <summary>{path.slice('../LICENSES/'.length, -4)}</summary>
              <pre lang="en">{text}</pre>
            </details>
          ))}
        </details>
      </section>
    </div>
  )
}
