import { localEarthLabel } from './earthNames'
import { planets, type Body, type Place } from './planets'

const names = {
  卡洛里盆地: 'Caloris Basin',
  贝多芬盆地: 'Beethoven Basin',
  莎士比亚区: 'Shakespeare Quadrangle',
  阿佛洛狄忒高地: 'Aphrodite Terra',
  麦克斯韦山: 'Maxwell Montes',
  伊师塔高地: 'Ishtar Terra',
  阿塔兰塔平原: 'Atalanta Planitia',
  北京: 'Beijing',
  上海: 'Shanghai',
  广州: 'Guangzhou',
  深圳: 'Shenzhen',
  杭州: 'Hangzhou',
  成都: 'Chengdu',
  重庆: 'Chongqing',
  武汉: 'Wuhan',
  西安: 'Xi’an',
  香港: 'Hong Kong',
  台北: 'Taipei',
  南京: 'Nanjing',
  东京: 'Tokyo',
  新加坡: 'Singapore',
  纽约: 'New York',
  巴黎: 'Paris',
  伦敦: 'London',
  悉尼: 'Sydney',
  旧金山: 'San Francisco',
  开罗: 'Cairo',
  静海基地: 'Tranquility Base',
  雨海: 'Mare Imbrium',
  '冯·卡门撞击坑': 'Von Kármán Crater',
  虹湾: 'Sinus Iridum',
  第谷环形山: 'Tycho Crater',
  水手峡谷: 'Valles Marineris',
  杰泽罗陨石坑: 'Jezero Crater',
  奥林匹斯山: 'Olympus Mons',
  盖尔陨石坑: 'Gale Crater',
  乌托邦平原: 'Utopia Planitia',
  埃律西昂平原: 'Elysium Planitia',
  希腊平原: 'Hellas Planitia',
  塔尔西斯高原: 'Tharsis Plateau',
  子午线高原: 'Meridiani Planum',
  大红斑附近: 'Great Red Spot region',
  北赤道带: 'North Equatorial Belt',
  赤道区: 'Equatorial Zone',
  南温带: 'South Temperate Belt',
  北半球云带: 'Northern cloud belt',
  北极六边形: 'North polar hexagon',
  南半球云带: 'Southern cloud belt',
  北极区: 'North polar region',
  南极区: 'South polar region',
  南半球风暴带: 'Southern storm belt',
  赤道附近: 'Near the equator',
  北半球中纬度: 'Northern midlatitudes',
  南半球中纬度: 'Southern midlatitudes',
  北半球低纬度: 'Northern low latitudes',
  南半球低纬度: 'Southern low latitudes',
  北冰洋: 'Arctic Ocean',
  南大洋: 'Southern Ocean',
  太平洋: 'Pacific Ocean',
  印度洋: 'Indian Ocean',
  地中海: 'Mediterranean Sea',
  大西洋: 'Atlantic Ocean',
  自选位置: 'Custom location',
  我的位置: 'My location',
}

const translations = new Map(Object.entries(names))
export function bodyLabel(body: Body, en: boolean) {
  return en ? body.charAt(0).toUpperCase() + body.slice(1) : planets[body].name
}
export function placeLabel({ body, name, lat, lon }: Place, en: boolean) {
  // Earlier builds saved this name in the last location and favorites.
  if (name === '地球映射点') name = '我的位置'
  if (translations.has(name)) return en ? translations.get(name)! : name
  return body === 'earth' ? localEarthLabel(name, lat, lon, en) : name
}

export const normalizeQuery = (value: string) =>
  value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f’']/g, '')

export function matchesPlace(place: Place, query: string) {
  return [place.name, placeLabel(place, true)].some((name) =>
    normalizeQuery(name).includes(normalizeQuery(query)),
  )
}
