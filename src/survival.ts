import type { Message } from './messages'
import { planets, type Body } from './planets'
import type { Day, Forecast, Reading, Sky } from './weather'

// Fictional colony operations. Use the original SI readings before unit conversion.
function thermal(body: Body, temperature: number): Message {
  if (body === 'venus') return '乘员留在轨道舱，派隔热探针下潜。'
  if (planets[body].gas) return '进入云层前，先给探针电池组预热。'
  if (planets[body].bare && temperature >= 32) return '让探测车退入阴影，检查冷却回路。'
  if (temperature <= -50) return '预热宇航服关节，将备用电池放入恒温舱。'
  if (planets[body].bare) return '跟踪阴影边界，地表温度可能骤变。'
  if (temperature >= 32) return '暂停露天施工，返回基地降温、补水。'
  if (temperature <= 5) return '扣好保温内衬，缩短舱外轮班时间。'
  if (body === 'mars') return '进入背阴坡前，测试宇航服加热器。'
  return '打开内衬通风口，为返程带一层保暖衣。'
}

function conditions(body: Body, sky: Sky, wind: number): Message {
  if (planets[body].bare)
    return sky === 'night' ? '切换地形雷达，沿返航信标行进。' : '放下遮阳面罩，留意阴影里的环形坑。'
  if (body === 'venus') return '用雷达穿透厚云，切换到非光学导航。'
  if (planets[body].gas)
    return sky === 'storm' ? '涡旋可能切断通信，召回云层探针。' : '保持轨道观测，这里没有可着陆的固体表面。'
  if (sky === 'storm') return '雷暴来临，停止勘测，进入坚固建筑并远离窗户。'
  if (sky === 'sandstorm' || (body === 'mars' && sky === 'wind')) return '暂停舱外作业，锁闭基地气闸，检查滤尘网。'
  if (sky === 'dust' || sky === 'haze') return '盖好光学镜头，检查气闸滤尘网。'
  if (wind >= 14) return '暂停外勤，远离临时搭建物。'
  if (sky === 'snow') return '积雪会盖住车辙，先布设返航信标。'
  if (sky === 'rain') return '封好设备箱，避开低洼积水区。'
  if (sky === 'fog') return '降低探测车速度，打开近距雷达。'
  if (sky === 'night' || sky === 'few') return '互检头盔灯，保持在基地信标覆盖范围内。'
  if (sky === 'cloud' || sky === 'partly') return '云层遮光，为基地的生命维持系统预留电量。'
  return '为外露传感器遮光，复核返航路线。'
}

export function survivalTips(body: Body, hour: Reading, data: Forecast) {
  const { gravity, gas } = planets[body]
  const { wind, pressure, solar, humidity } = data
  function windTip(): Message {
    if (gas) return wind >= 180 ? '进入高速喷流，收起探针翼片。' : '用中继星跟踪探针漂移。'
    if (body === 'mars') return wind >= 9 ? '遮护外露密封圈，防止风沙磨损。' : '检查采样口是否积尘。'
    if (body === 'venus') return '浓密大气中，微风也会使探针受力。'
    if (wind >= 14 || data.sky === 'storm') return '停飞无人机，留在室内关注阵风预警。'
    if (wind >= 6) return '固定散件，收起中继天线杆。'
    return '放飞气象气球前，先确认来风方向。'
  }
  function pressureTip(): Message {
    if (gas) return '此层仅供定位，维持舱体密封。'
    if (body === 'venus') return '保持探针密封，监测外壳形变。'
    if (body === 'mars')
      return pressure < 4 ? '大气极稀薄，复检压力服气密性。' : '维持压力服增压，使用独立供氧。'
    if (pressure < 850) return '空气稀薄，降低活动强度，留意高原反应。'
    if (pressure > 1025) return '开舱前先确认气闸内外压差。'
    return '按当地气压校准腕式高度计。'
  }
  return {
    temperature: thermal(body, hour.apparent ?? hour.temp),
    weather: conditions(body, hour.sky, hour.wind),
    wind: windTip(),
    pressure: pressureTip(),
    humidity:
      humidity != null && humidity >= 75
        ? '开启面罩除雾，保持镜组干燥。'
        : humidity != null && humidity <= 30
          ? '检查基地供水和居住舱加湿器。'
          : '把温室的备用传感器放入干燥箱。',
    solar:
      solar >= 800
        ? '将外露镜组收回遮阳板后方。'
        : solar < 50
          ? '切换储能供电，留足返航电量。'
          : '安排充电前先核对光伏板实际输出。',
    gravity:
      gravity < 5
        ? '小步移动，用系绳固定工具。'
        : gravity > 15
          ? '降低载荷，改派无人侦察器。'
          : gas
            ? '按当地重力重算浮空探针升力。'
            : '按当地重力校准外骨骼助力。',
    vacuum: '气闸减压前，复检两道压力服密封和备用氧源。',
  } as const satisfies Record<string, Message>
}

export function dailyTip(body: Body, day: Day): Message {
  if (day.sky === 'storm' || day.sky === 'sandstorm' || day.wind >= 14)
    return conditions(body, day.sky, day.wind)
  if (day.high - day.low >= 25) return '昼夜温差大，携带加热和冷却两套模块。'
  if (day.high >= 32 || day.low <= 5) return thermal(body, day.high >= 32 ? day.high : day.low)
  return conditions(body, day.sky, day.wind)
}
