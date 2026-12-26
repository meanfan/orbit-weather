import { earthName } from './earthNames'
export const bodies = [
  'mercury',
  'venus',
  'earth',
  'moon',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
] as const
export type Body = (typeof bodies)[number]
export type Point = { lat: number; lon: number }
export type Place = Point & { body: Body; name: string }
export type Planet = {
  name: string
  color: string
  radius: number
  gravity: number
  au: number
  solarHours: number
  sites: [string, number, number][]
  gas?: boolean
  bare?: boolean
}

// East-positive longitudes, in degrees. The outer planets use a reference pressure level.
export const planets: Record<Body, Planet> = {
  mercury: {
    name: '水星',
    color: '#d6c4b8',
    radius: 2439.7,
    gravity: 3.7,
    au: 0.387,
    solarHours: 4222.6,
    bare: true,
    sites: [
      ['卡洛里盆地', 30.5, 162.7],
      ['贝多芬盆地', -20.8, -123.8],
      ['莎士比亚区', 22.5, -135],
    ],
  },
  venus: {
    name: '金星',
    color: '#ffcd80',
    radius: 6051.8,
    gravity: 8.87,
    au: 0.723,
    solarHours: -2802,
    sites: [
      ['阿佛洛狄忒高地', -5.8, 104.8],
      ['麦克斯韦山', 65.2, 3.3],
      ['伊师塔高地', 70.4, 27.5],
      ['阿塔兰塔平原', 45.6, 165.8],
    ],
  },
  earth: {
    name: '地球',
    color: '#8bc5ff',
    radius: 6371,
    gravity: 9.81,
    au: 1,
    solarHours: 24,
    sites: [
      ['北京', 39.9042, 116.4074],
      ['上海', 31.2304, 121.4737],
      ['广州', 23.1291, 113.2644],
      ['深圳', 22.5431, 114.0579],
      ['杭州', 30.2741, 120.1551],
      ['成都', 30.5728, 104.0668],
      ['重庆', 29.563, 106.5516],
      ['武汉', 30.5928, 114.3055],
      ['西安', 34.3416, 108.9398],
      ['香港', 22.3193, 114.1694],
      ['台北', 25.033, 121.5654],
      ['南京', 32.06, 118.7969],
      ['东京', 35.6762, 139.6503],
      ['新加坡', 1.3521, 103.8198],
      ['纽约', 40.7128, -74.006],
      ['巴黎', 48.8566, 2.3522],
      ['伦敦', 51.5074, -0.1278],
      ['悉尼', -33.8688, 151.2093],
      ['旧金山', 37.7749, -122.4194],
      ['开罗', 30.0444, 31.2357],
    ],
  },
  moon: {
    name: '月球',
    color: '#ccdaee',
    radius: 1737.4,
    gravity: 1.62,
    au: 1,
    solarHours: 708.73,
    bare: true,
    sites: [
      ['静海基地', 0.6741, 23.473],
      ['雨海', 32.8, -15.6],
      ['冯·卡门撞击坑', -44.45, 176.3],
      ['虹湾', 44.1, -31.5],
      ['第谷环形山', -43.31, -11.36],
    ],
  },
  mars: {
    name: '火星',
    color: '#ffab7e',
    radius: 3389.5,
    gravity: 3.71,
    au: 1.524,
    solarHours: 24.65979,
    sites: [
      ['水手峡谷', -13.9, -59.2],
      ['杰泽罗陨石坑', 18.44, 77.45],
      ['奥林匹斯山', 18.65, -133.8],
      ['盖尔陨石坑', -5.4, 137.8],
      ['乌托邦平原', 25.07, 109.93],
      ['埃律西昂平原', 4.5, 135.6],
      ['希腊平原', -42.4, 70.5],
      ['塔尔西斯高原', 0, -110],
      ['子午线高原', -2.95, -5.55],
    ],
  },
  jupiter: {
    name: '木星',
    color: '#efbc97',
    radius: 69911,
    gravity: 24.79,
    au: 5.203,
    solarHours: 9.925,
    gas: true,
    sites: [
      ['大红斑附近', -21.2, -48.6],
      ['北赤道带', 12, 87],
      ['赤道区', 0, 0],
      ['南温带', -27.1, 132],
    ],
  },
  saturn: {
    name: '土星',
    color: '#f1d5a4',
    radius: 58232,
    gravity: 10.44,
    au: 9.537,
    solarHours: 10.656,
    gas: true,
    sites: [
      ['北半球云带', 21.5, 45],
      ['赤道区', 0, 95],
      ['南温带', -34.4, -62],
      ['北极六边形', 78, 0],
    ],
  },
  uranus: {
    name: '天王星',
    color: '#9ce6ee',
    radius: 25362,
    gravity: 8.69,
    au: 19.19,
    solarHours: -17.24,
    gas: true,
    sites: [
      ['南半球云带', -35, 54],
      ['赤道区', 0, 0],
      ['北极区', 80, 70],
    ],
  },
  neptune: {
    name: '海王星',
    color: '#8aaaff',
    radius: 24622,
    gravity: 11.15,
    au: 30.07,
    solarHours: 16.11,
    gas: true,
    sites: [
      ['南半球风暴带', -22, 45],
      ['赤道区', 0, 0],
      ['北半球云带', 38, 121],
    ],
  },
}
export const sites = (body: Body): Place[] =>
  planets[body].sites.map(([name, lat, lon]) => ({ name, lat, lon, body }))

export const initial = sites('mars')[0]
export const wrap = (n: number, length = 360) => ((n % length) + length) % length
export const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
export const radians = Math.PI / 180
export const formatCoords = ({ lat, lon }: Point) =>
  Math.abs(lat).toFixed(2) +
  '°' +
  (lat < 0 ? 'S' : 'N') +
  '  ' +
  Math.abs(lon).toFixed(2) +
  '°' +
  (lon < 0 ? 'W' : 'E')
export const key = (place: Place) => place.body + ':' + formatCoords(place)

export function identify(body: Body, point: Point): Place {
  const lat = +point.lat.toFixed(4),
    lon = +point.lon.toFixed(4)
  const known = sites(body).find(
    (s) =>
      Math.hypot(lat - s.lat, (wrap(lon - s.lon + 180) - 180) * Math.cos(lat * radians)) <
      (body === 'earth' ? 0.18 : 0.7),
  )
  const region =
    Math.abs(lat) < 5
      ? '赤道附近'
      : (lat > 0 ? '北' : '南') +
        (Math.abs(lat) > 70 ? '极区' : Math.abs(lat) > 30 ? '半球中纬度' : '半球低纬度')
  return { body, lat, lon, name: known?.name || (body === 'earth' ? earthName(lat, lon) : region) }
}
