import { useEffect, useState } from 'react'
import { key, type Place } from './planets'
import { sunlight } from './sun'
import { project } from './projection'
import { earthWeather, model, type Forecast, type Hour } from './weather'

export function load<T>(name: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem('orbit:' + name) ?? 'null') ?? initial
  } catch {
    return initial
  }
}
function save(name: string, value: unknown) {
  try {
    localStorage.setItem('orbit:' + name, JSON.stringify(value))
  } catch {
    /* Private browsing and quota limitations should not prevent use. */
  }
}
export function useStored<T>(name: string, value: T) {
  const [state, setState] = useState<T>(() => load(name, value))
  useEffect(() => save(name, state), [name, state])
  return [state, setState] as const
}

type Snapshot = { id: string; data: Forecast; at: number }
function recentWeather(id: string, now: number): Snapshot | null {
  const last = load<Snapshot | null>('last-weather', null)
  if (
    last?.id !== id ||
    !Number.isFinite(last.at) ||
    last.at > now ||
    now - last.at >= 3600000 ||
    !Array.isArray(last.data?.hours) ||
    !Number.isFinite(last.data.hours[0]?.time) ||
    !Array.isArray(last.data.days) ||
    last.data.days.length < 2
  )
    return null
  return { ...last, data: { ...last.data, source: 'cache' } }
}

// Cached observations and 15-minute forecast refreshes must never freeze sunrise.
function localSky(h: Hour, place: Place, time: number): Hour {
  const day = project(sunlight(place.body, time), { ...place, tilt: 0 }).z > 0
  if (h.sky === 'night' || h.sky === 'sun')
    return { ...h, time, day, sky: day ? 'sun' : 'night', desc: day ? '晴朗' : '晴夜' }
  if (h.sky === 'partly' || h.sky === 'few') return { ...h, time, day, sky: day ? 'partly' : 'few' }
  return { ...h, time, day }
}
export function useWeather(place: Place) {
  const [now, setNow] = useState(Date.now)
  const [refresh, setRefresh] = useState(0)
  const id = key(place)
  // Start a restored Earth session with its actual weather while the request is in flight.
  const [result, setResult] = useState(() => (place.body === 'earth' ? recentWeather(id, now) : null))
  const quarter = Math.floor(now / 900000)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15000)
    function wake() {
      setNow(Date.now())
    }
    function online() {
      setRefresh((n) => n + 1)
    }
    window.addEventListener('focus', wake)
    window.addEventListener('online', online)
    return () => {
      clearInterval(timer)
      window.removeEventListener('focus', wake)
      window.removeEventListener('online', online)
    }
  }, [])
  useEffect(() => {
    if (place.body !== 'earth') return
    const cancel = new AbortController()
    let ignore = false
    const timeout = setTimeout(() => cancel.abort(), 9000)
    function update(data: Forecast, at = Date.now()) {
      if (ignore) return
      setNow(Date.now())
      setResult({ id, data, at })
      if (data.source === 'earth') save('last-weather', { id, data, at })
    }
    earthWeather(place, cancel.signal)
      .then((data) => update(data))
      .catch(() => {
        if (ignore) return
        const last = recentWeather(id, Date.now())
        if (last) update(last.data, last.at)
        else update(model(place, Date.now()))
      })
      .finally(() => clearTimeout(timeout))
    return () => {
      ignore = true
      clearTimeout(timeout)
      cancel.abort()
    }
  }, [id, place, quarter, refresh])
  let data = model(place, now)
  if (place.body === 'earth') {
    if (result?.id === id && result.data.source !== 'offline') {
      const hours = result.data.hours.map((h, i) => localSky(h, place, i === 0 ? now : h.time))
      data = {
        ...result.data,
        sky: hours[0].sky,
        desc: hours[0].desc,
        hours,
        hour: result.data.hour + (now - result.at) / 3600000,
      }
    } else if (result?.id !== id) data.source = 'loading'
  }
  return {
    data,
    now,
    retry: () => {
      setResult(null)
      setRefresh((n) => n + 1)
    },
  }
}
