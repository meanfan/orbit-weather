import { meteo, weatherURL } from './meteo'
import { clamp, planets, radians as rad, wrap, type Place, type Body } from './planets'

export type Sky =
  'sun' | 'night' | 'dust' | 'haze' | 'cloud' | 'partly' | 'few' | 'storm' | 'rain' | 'snow' | 'wind' | 'fog'
export type Reading = { temp: number; wind: number; sky: Sky; desc: string }
export type Hour = Reading & {
  label: string
  day: boolean
  time: number
  tomorrow: boolean
  pressure?: number
  solar?: number
  direction?: number
  humidity?: number
}
export type Day = { label: string; low: number; high: number; sky: Sky; desc: string; wind: number }
export type Forecast = Reading & {
  hour: number
  hours: Hour[]
  days: Day[]
  pressure: number
  direction: number
  humidity?: number
  source: 'model' | 'earth' | 'offline' | 'cache' | 'loading'
  stamp: number
  solar: number
  timeLabel: string
}
export type Units = { temp: '°C' | '°F' | 'K'; speed: 'm/s' | 'km/h' }
export const temp = (t: number, u: Units) =>
  Math.round(u.temp === '°F' ? t * 1.8 + 32 : u.temp === 'K' ? t + 273.15 : t) + (u.temp === 'K' ? ' K' : '°')
export const speed = (w: number, u: Units) => +(w * (u.speed === 'km/h' ? 3.6 : 1)).toFixed(1)
export const compass = (deg: number) =>
  ['北', '东北', '东', '东南', '南', '西南', '西', '西北'][wrap(Math.round(deg / 45), 8)] + '风'
const pad = (n: number) => String(n).padStart(2, '0')
export const clock = (hour: number) =>
  pad(wrap(Math.floor(hour), 24)) + ':' + pad(wrap(Math.floor(hour * 60), 60))
const daysOfWeek = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
function dailyLabel(start: number, i: number) {
  return i === 0 ? '今天' : i === 1 ? '明天' : daysOfWeek[(start + i) % 7]
}
const HOUR = 3600000

// Mean local solar time, scaled to 24 parts of one Martian sol.
// The fixed TT-UTC offset is appropriate for the present era (NASA Mars24).
export function marsSol(ms: number, lon: number) {
  return (
    (ms / (24 * HOUR) + 2440587.5 + 69.184 / 86400 - 2451549.5) / 1.0274912517 + 44796 - 0.00096 + lon / 360
  )
}

const giants = {
  jupiter: [-108, 95],
  saturn: [-139, 225],
  uranus: [-197, 115],
  neptune: [-201, 285],
} as const

// East-positive subsolar longitude and seasonal declination. Other bodies use
// the same approximate solar phase as their temperature model.
export function sunlight(body: Body, now: number) {
  const date = now / 86400000 - 10957.5
  const info = planets[body]
  const phase =
    body === 'moon'
      ? ((date - 5.26) * 360) / 29.53059 + 180
      : body === 'mercury'
        ? ((date - 42) * 24 * 360) / info.solarHours
        : body === 'mars'
          ? marsSol(now, 0) * 360 - 180
          : body === 'earth'
            ? (now / HOUR) * 15 - 180
            : (date * 24 * 360) / info.solarHours
  const meanAnomaly = (19.387 + 0.52402075 * date) * rad
  const ls =
    (270.3863 + 0.5240384 * date + 10.691 * Math.sin(meanAnomaly) + 0.623 * Math.sin(2 * meanAnomaly)) * rad
  const dec =
    body === 'mars'
      ? Math.asin(0.425 * Math.sin(ls))
      : body === 'earth'
        ? 0.409 * Math.sin(((date - 79) * Math.PI * 2) / 365.25)
        : 0

  return { lat: dec / rad, lon: 180 - wrap(phase + 180), ls, meanAnomaly }
}

export function model(place: Place, now: number): Forecast {
  const { body, lat, lon } = place,
    info = planets[body]
  const t = now / HOUR,
    sol = marsSol(now, lon)
  const hour =
    body === 'mars' ? wrap(sol * 24, 24) : wrap(t + (body === 'earth' ? Math.round(lon / 15) : 0), 24)
  const dayStart = Math.floor(body === 'earth' ? (t + Math.round(lon / 15)) / 24 : t / 24)
  const latR = lat * rad,
    polar = Math.sin(latR) ** 2
  const epoch = now / 86400000 - 10957.5
  function sample(offset: number) {
    const date = epoch + (offset * (body === 'mars' ? 1.0274912517 : 1)) / 24
    const time = now + offset * HOUR * (body === 'mars' ? 1.0274912517 : 1)
    const sunPosition = sunlight(body, time)
    const { ls, meanAnomaly } = sunPosition
    const dec = sunPosition.lat * rad
    const hourAngle = wrap(lon - sunPosition.lon + 180) - 180
    const exposure = Math.cos(latR) * Math.cos(dec)
    const season = Math.sin(latR) * Math.sin(dec)
    const sun = clamp(Math.cos(hourAngle * rad) * exposure + season, 0, 1)
    const solar = Math.round((sun * 1361) / info.au ** 2)
    const day = sun > 0
    const theta = (hourAngle - 38) * rad
    const wave = Math.sin(date * 1.7 + lon * rad * 2) + 0.47 * Math.sin(date * 4.1 + latR)
    let temp = 0,
      wind = 0,
      pressure = 0,
      sky: Sky = day ? 'sun' : 'night',
      desc = day ? '晴朗' : '晴夜'
    if (body === 'mars') {
      // Smooth regional altitude approximations (km), not a digital elevation model.
      const feature = (la: number, lo: number, width: number) =>
        Math.exp(-((lat - la) ** 2 + (wrap(lon - lo + 180) - 180) ** 2) / (width * width))
      const altitude =
        19 * feature(18.65, -133.8, 5) -
        4.2 * feature(-13.9, -59.2, 9) -
        6 * feature(-42.4, 70.5, 14) -
        2.5 * feature(25, 110, 17)
      temp = clamp(
        -60 -
          42 * polar +
          68 * season +
          36 * Math.cos(theta) * exposure +
          4 * wave -
          5 * Math.cos(meanAnomaly + Math.PI) -
          1.55 * altitude,
        -127,
        19,
      )
      wind = Math.max(0.6, 5.1 + 2.3 * Math.sin(theta + lon * rad) + 1.4 * wave + sun * 3.1)
      pressure = 6.15 * Math.exp(-altitude / 10.8) * (1 + 0.09 * Math.sin(ls) + 0.036 * Math.cos(theta * 2))
      const dusty = Math.sin(hourAngle * rad * 1.77 + lon * rad * 0.55) + 0.35 * wave
      if (wind > 10.5) {
        sky = 'wind'
        desc = '扬沙'
      } else if (day && dusty < 0.4) {
        sky = 'dust'
        desc = '晴间浮尘'
      } else if (!day && dusty < -0.1) {
        sky = 'haze'
        desc = '夜间浮尘'
      } else if (day && sun < 0.34) {
        sky = 'partly'
        desc = '薄云'
      }
    } else if (body === 'moon' || body === 'mercury') {
      const floor = body === 'moon' ? 93 : 101
      temp =
        Math.pow(floor ** 4 + sun * (body === 'moon' ? 390 : 670) ** 4, 0.25) -
        273.15 -
        (day ? 0 : 12 * Math.cos(theta + Math.PI))
      desc = day ? '日照区' : '背阳区'
    } else if (body === 'venus') {
      temp = 464 - 4 * polar + 0.6 * Math.cos(theta) + 0.4 * wave
      pressure = 92000 - 1350 * polar + 100 * wave
      wind = 0.7 + 0.19 * wave
      sky = 'cloud'
      desc = '浓密云层'
    } else if (body === 'earth') {
      temp = 25 - 39 * polar + 32 * season + 6 * Math.cos(theta) * exposure + 2 * wave
      pressure = 1013 + 6 * wave
      wind = Math.max(0.3, 4 + 2 * wave + Math.cos(theta))
      if (wave < 0.3) {
        sky = day ? 'partly' : 'few'
        desc = '多云'
      }
    } else {
      const [mean, jet] = giants[body]
      temp = mean - 5 * polar + Math.cos(theta) * 2 + wave * 1.4
      pressure = 1000
      wind = jet * (1 + 0.44 * Math.sin(10 * latR) + 0.06 * wave)
      sky = wave > 1 ? 'storm' : wave < -0.3 ? 'cloud' : 'wind'
      desc = sky === 'storm' ? '强对流' : sky === 'cloud' ? '云带覆盖' : '强风'
    }
    return {
      temp,
      wind,
      pressure,
      sky,
      desc,
      solar,
      day,
      time,
      direction: wrap(lon + Math.sin(time / HOUR / 12) * 56 + lat * 3.15 + 180),
    }
  }
  const current = sample(0),
    fullHour = hour % 1
  const hours = Array.from({ length: 24 }, (_, i) => ({
    ...sample(i === 0 ? 0 : i - fullHour),
    tomorrow: Math.floor(hour) + i >= 24,
    label: i === 0 ? '现在' : clock(Math.floor(hour) + i),
  }))
  const days = Array.from({ length: 7 }, (_, i) => {
    const start = i * 24 - hour,
      items = Array.from({ length: 24 }, (_, j) => sample(start + j))
    const noon = items[13]
    const ts = items.map((v) => v.temp)
    if (!i) ts.push(current.temp)
    return {
      label:
        body === 'mars'
          ? i === 0
            ? '今天'
            : i === 1
              ? '明天'
              : 'Sol ' + (Math.floor(sol) + i)
          : dailyLabel(new Date(dayStart * 86400000).getUTCDay(), i),
      low: Math.min(...ts),
      high: Math.max(...ts),
      sky: noon.sky,
      desc: noon.desc,
      wind: Math.max(...items.map((v) => v.wind)),
    }
  })
  return {
    ...current,
    hours,
    days,
    hour,
    source: body === 'earth' ? 'offline' : 'model',
    stamp: now,
    timeLabel: body === 'mars' ? '火星时' : body === 'earth' ? '估算区时' : 'UTC',
  }
}

function conditions(code: number, day: number): { sky: Sky; desc: string } {
  if (code === 0) return { sky: day ? 'sun' : 'night', desc: day ? '晴朗' : '晴夜' }
  if (code <= 2) return { sky: day ? 'partly' : 'few', desc: code === 1 ? '少云' : '多云' }
  if (code === 3) return { sky: 'cloud', desc: '阴天' }
  if (code <= 48) return { sky: 'fog', desc: '雾' }
  if (code >= 95) return { sky: 'storm', desc: '雷暴' }
  if ((code >= 71 && code < 80) || code === 85 || code === 86) return { sky: 'snow', desc: '降雪' }
  return { sky: 'rain', desc: code < 60 ? '毛毛雨' : code >= 80 ? '阵雨' : '降雨' }
}
type EarthSeries = {
  time: string[]
  temperature_2m: number[]
  wind_speed_10m: number[]
  weather_code: number[]
  is_day: number[]
  wind_direction_10m?: number[]
  surface_pressure?: number[]
  relative_humidity_2m?: number[]
}
type EarthData = {
  utc_offset_seconds: number
  current: {
    time: string
    temperature_2m: number
    wind_speed_10m: number
    wind_direction_10m: number
    surface_pressure: number
    relative_humidity_2m: number
    weather_code: number
    is_day: number
  }
  hourly: EarthSeries
  daily: {
    time: string[]
    temperature_2m_min: number[]
    temperature_2m_max: number[]
    weather_code: number[]
    wind_speed_10m_max: number[]
  }
}
export function parseEarth(data: EarthData, now: number): Forecast {
  const { current: c, hourly: h, daily: d } = data
  const index = h.time.indexOf(c.time.slice(0, 13) + ':00')
  if (index < 0 || !Number.isFinite(c.temperature_2m) || h.time.length < index + 24 || d.time.length < 7)
    throw Error('缺少预报')
  const current = { temp: c.temperature_2m, wind: c.wind_speed_10m, ...conditions(c.weather_code, c.is_day) }
  const hours: Hour[] = [{ ...current, label: '现在', time: now, tomorrow: false, day: !!c.is_day }]
  for (let i = index + 1; i < index + 24; i++)
    hours.push({
      label: h.time[i].slice(11, 16),
      tomorrow: h.time[i].slice(0, 10) !== c.time.slice(0, 10),
      time: Date.parse(h.time[i] + 'Z') - data.utc_offset_seconds * 1000,
      day: !!h.is_day[i],
      temp: h.temperature_2m[i],
      wind: h.wind_speed_10m[i],
      ...(h.surface_pressure?.[i] != null &&
      h.relative_humidity_2m?.[i] != null &&
      h.wind_direction_10m?.[i] != null
        ? {
            pressure: h.surface_pressure[i],
            direction: h.wind_direction_10m[i],
            humidity: h.relative_humidity_2m[i],
          }
        : {}),
      ...conditions(h.weather_code[i], h.is_day[i]),
    })
  const start = new Date(d.time[0]).getUTCDay()
  const days = d.time.slice(0, 7).map((_, i) => ({
    label: dailyLabel(start, i),
    low: d.temperature_2m_min[i],
    high: d.temperature_2m_max[i],
    wind: d.wind_speed_10m_max[i],
    ...conditions(d.weather_code[i], 1),
  }))
  return {
    ...current,
    hours,
    days,
    pressure: c.surface_pressure,
    humidity: c.relative_humidity_2m,
    direction: c.wind_direction_10m,
    stamp: Date.parse(c.time + 'Z') - data.utc_offset_seconds * 1000,
    source: 'earth',
    solar: 0,
    hour: wrap((now / 1000 + data.utc_offset_seconds) / 3600, 24),
    timeLabel: '当地时间',
  }
}

export async function earthWeather(place: Place, signal: AbortSignal) {
  const lat = place.lat.toFixed(4),
    lon = place.lon.toFixed(4)
  const data = await meteo('/api/weather?' + new URLSearchParams({ lat, lon }), weatherURL(lat, lon), signal)
  return parseEarth(data, Date.now())
}
