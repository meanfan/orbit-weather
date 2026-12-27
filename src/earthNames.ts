import geography from './places.json'
const cities = geography.cities as [string, number, number, string][]
const land = geography.land as [string, number, number, number, number, number[], string][]

// Resolve a label only. Never snap the coordinates used for forecasting to a city centroid.
export function earthName(lat: number, lon: number) {
  const x = lon * 100,
    y = lat * 100
  let nearest = '',
    distance = 54
  const c = Math.cos((lat * Math.PI) / 180)
  for (const [name, cx, cy] of cities) {
    if (Math.abs(y - cy) > distance) continue
    const d = Math.hypot((x - cx) * c, y - cy)
    if (d < distance) {
      nearest = name
      distance = d
    }
  }
  if (nearest) return nearest + (distance > 14 ? '附近' : '')
  for (const [name, x0, x1, y0, y1, loop] of land) {
    if (x < x0 || x > x1 || y < y0 || y > y1) continue
    let inside = false
    for (let i = 0, j = loop.length - 2; i < loop.length; j = i, i += 2) {
      const ax = loop[i],
        ay = loop[i + 1],
        bx = loop[j],
        by = loop[j + 1]
      if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside
    }
    if (inside) return name
  }
  if (lat > 66) return '北冰洋'
  if (lat < -60) return '南大洋'
  if (lon > 120 || lon < -70) return '太平洋'
  if (lon > 20 && lat < 27) return '印度洋'
  if (lon > -5 && lat > 29 && lat < 46 && lon < 36) return '地中海'
  if (lon < 15) return '大西洋'
  return '自选位置'
}

// Resolve saved labels in place, including old favorites without a language field.
// Some cities share a name. Match the same part of the map before translating.
export function localEarthLabel(name: string, lat: number, lon: number, en: boolean) {
  const nearby = name.endsWith('附近')
  const label = nearby ? name.slice(0, -2) : name
  const region = land.find(([zh]) => zh === name)
  if (region && en) return region[6]
  let distance = 0.65
  let result = name
  for (const [zh, x, y, english] of cities) {
    if (label !== (en ? zh : english)) continue
    const d = Math.hypot((lon - x / 100) * Math.cos((lat * Math.PI) / 180), lat - y / 100)
    if (d < distance) {
      result = en ? (nearby ? 'Near ' : '') + english : zh
      distance = d
    }
  }
  return result
}
