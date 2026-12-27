export const weatherURL = (latitude: string, longitude: string) =>
  'https://api.open-meteo.com/v1/forecast?' +
  new URLSearchParams({
    latitude,
    longitude,
    current:
      'temperature_2m,apparent_temperature,relative_humidity_2m,is_day,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m',
    hourly:
      'temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day,wind_direction_10m,surface_pressure,relative_humidity_2m',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,wind_speed_10m_max',
    wind_speed_unit: 'ms',
    timezone: 'auto',
    forecast_days: '7',
  })
export const geocodeURL = (name: string, language: 'en' | 'zh' = 'zh') =>
  'https://geocoding-api.open-meteo.com/v1/search?' + new URLSearchParams({ name, count: '7', language })

// A plain static host can serve the same bundle without the optional relay.
export async function meteo(route: string, direct: string, signal: AbortSignal) {
  if (import.meta.env?.MODE !== 'native') {
    const response = await fetch(route, { signal, cache: 'no-store' }).catch(() => null)
    if (response?.ok && response.headers.get('content-type')?.includes('application/json'))
      return response.json()
  }
  const fallback = await fetch(direct, { signal })
  if (!fallback.ok) throw new Error('气象服务暂不可用')
  return fallback.json()
}
