# 星际天气 · Orbit Weather

[English](README.md) · **简体中文**

[![最新版本](https://img.shields.io/github/v/release/meanfan/orbit-weather?label=Release)](https://github.com/meanfan/orbit-weather/releases/latest)
[![构建](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml/badge.svg)](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml)
[![代码许可 MITNC-1.0](https://img.shields.io/badge/code-MITNC--1.0-red)](LICENSE)

查完家门口的天气，再去火星水手峡谷看一场日落。星际天气支持在三维球面上探索太阳系八大行星和月球。地球预报来自 Open-Meteo，其余八个天体采用科普模型估算。

[下载最新版本](https://github.com/meanfan/orbit-weather/releases/latest) · [反馈问题](https://github.com/meanfan/orbit-weather/issues)

支持**简体中文和英文**。默认跟随系统语言，也可以在 **设置 → 语言** 中选择「中文」或「English」。语言偏好保存在当前设备，离线也能切换。

## 界面截图

[![宽屏版火星水手峡谷天气预报](docs/images/wide-zh.jpg)](docs/images/wide-zh.jpg)

[查看宽屏版三维选点界面](docs/images/picker-zh.jpg)

<p align="center">
  <img src="docs/images/mars.jpg" width="24%" alt="火星水手峡谷的昼夜分界">
  <img src="docs/images/planets.jpg" width="24%" alt="选择八大行星或月球">
  <img src="docs/images/earth.jpg" width="24%" alt="北京雨天与三维地球">
  <img src="docs/images/forecast.jpg" width="24%" alt="飘雪背景下的七日预报与气象指标">
</p>

手机端的地球截图使用示例天气，展示下雨和下雪的效果。

## 下载

| 平台 | 下载 | 适用设备 |
| --- | --- | --- |
| Android | [APK](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-android.apk) | Android 7 及以上 |
| Windows | [EXE](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-win-x64.exe) | 64 位 Intel 或 AMD 电脑 |
| macOS | [Apple 芯片版 DMG](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-mac-arm64.dmg) · [Intel 版 DMG](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-mac-x64.dmg) | 在「关于本机」中查看芯片型号 |
| iOS 和 iPadOS | [IPA](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-ios.ipa) | 适用于 iOS 15 及以上的开发者包，安装前需配置设备授权 |

[SHA-256 校验值](https://github.com/meanfan/orbit-weather/releases/latest/download/SHA256SUMS.txt) · [历史版本与安装提示](https://github.com/meanfan/orbit-weather/releases)

## 开始探索

1. 点击 **切换星球**，或按 **Ctrl / ⌘ + K**。可以用中文或英文搜索星球和地标、拖动球面后点击选点，也可以输入十进制度数。东经和北纬为正。
2. 点击 **查看天气**。点一下星标就能收藏地点。
3. 横向浏览未来 24 小时的气温和风速，展开七日预报中的日期查看详情。点选某个小时可预览当时的日照和天气，点击 **回到现在** 或按 **Esc** 退出预览。
4. 点击 **查看晨昏线** 将镜头转到昼夜分界。转动星球和滚动列表时，时间与同一地点的日照保持一致。

云层、雨雪和沙尘在整个预报页面的背景中流动。可在 **设置** 中切换单位和关闭动态效果。Android 还支持透明系统栏和全屏隐藏。

### 从地球定位

点击首页星球下方的导航箭头，或在选点页选择 **使用我的位置**（地球）或 **从地球定位**（其他星球）。首页会直接更新天气，选点页可以先核对经纬度，再点 **查看天气**。如果设备无法定位，仍可手动输入坐标或在球面选点。

地球使用设备返回的经纬度。其他星球显示 **地球映射点**，保留南北纬度，按定位时的当地真太阳时换算经度。换算会考虑金星和天王星的逆向自转。这是便于比较的模拟位置，实际昼夜仍取决于该星球的季节和日照。

仅在点击定位时读取一次位置。在本次使用中切换星球会沿用同一次定位，手动选点后停止沿用。坐标不会随预报时间移动，再次定位可更新。跨星球换算在本机完成，只保存选定地点。网页版定位需要 HTTPS 或 localhost。

### 可选设置

以下功能默认关闭，可在 **设置** 中独立开启，偏好保存在当前设备。

- **屏幕常亮** 适用于 Android、iOS 和支持此功能的移动浏览器。仅在应用处于前台时保持亮屏，会增加耗电。
- **效果增强** 在整页背景中呈现热浪、霜花和更强的阵风。地球优先采用 Open-Meteo 提供的体感温度，其他星球使用模型温度。静态模式下背景保持静止。
- 开启 **生存建议** 后，所选时段、各项指标和展开的每日预报都会提供 **星球殖民** 主题提示，例如检查基地气闸、为生命维持系统预留电量。内容仅供娱乐。

## 数据与隐私

- **地球** 使用 [Open-Meteo](https://open-meteo.com/) 的网格预报和[地名搜索](https://open-meteo.com/en/docs/geocoding-api)，地名数据来自 GeoNames。每 15 分钟尝试刷新预报。商业使用前请核对数据提供方的服务条款。
- **其他天体** 根据经纬度、光照和天体参数估算温度、气压及风速。一个火星日约为 24 小时 39 分钟，气态巨行星和冰巨行星采用 1 bar 参考气压层。模型用于科普探索，请勿用作安全决策依据。
- **昼夜** 由 [Astronomy Engine](https://github.com/cosinekitty/astronomy) 根据轨道和自转计算，时钟每 15 秒刷新。云图、夜灯和地景为视觉模拟。日照模型未计入大气折射、地形遮挡和日食。
- **离线使用** 需要先完成资源缓存。地球可复用最近一小时内同一地点的预报，其余情况标注 **离线估算**。收藏与偏好保存在当前设备。获取天气和搜索地名时，会向数据提供方发送坐标或搜索词。

## 本地运行

需要 Node.js 24.5 或更高版本和 npm。

```sh
git clone https://github.com/meanfan/orbit-weather.git
cd orbit-weather
npm ci
npm run dev
```

打开 Vite 输出的网址。预览生产构建时，依次执行 `npm run build` 和 `npm run preview -- --port 4173 --strictPort`。将 `dist/` 发布到 HTTPS 网站根目录即可支持安装与离线使用。

| 用途 | 命令 |
| --- | --- |
| 单元测试 | `npm test` |
| 启动预览后运行浏览器测试 | `npm run test:language`、`npm run test:scene`、`npm run test:ui`、`npm run test:offline` |
| 同步 Capacitor 移动端项目 | `npm run sync:android` 或 `npm run sync:ios` |
| 构建 Electron 桌面应用 | 先执行 `npm ci --prefix desktop`，再在 macOS 执行 `npm run dmg`，或在 Windows 执行 `npm run exe` |

浏览器测试默认使用 Chromium，可用 `CHROME_PATH` 和 `APP_URL` 修改浏览器路径和预览地址。界面与离线测试需要访问 Open-Meteo。Android 构建需要 JDK 21 和 Android SDK 36，iOS 构建需要 macOS 和 Xcode 26。

## 资源与许可

应用代码采用 [MIT + NO CLAUDE License（MITNC-1.0）](LICENSE)。除第 2 条规定的 Anthropic, PBC 及相关主体和系统外，其他使用者可依许可商用、修改和再分发。副本须保留版权声明、许可声明和第 2 条，再分发及衍生作品仍受第 2 条约束。

可在应用内的 **设置 → 数据来源与说明 → 许可证** 离线查看许可原文和第三方声明。

已发布的 [v1.0.0](https://github.com/meanfan/orbit-weather/blob/v1.0.0/LICENSE) 和 [v1.1.0](https://github.com/meanfan/orbit-weather/blob/v1.1.0/LICENSE) 仍适用原 MIT 许可。第三方资源遵循各自的许可条款。

- 星球贴图来自 [Solar System Scope](https://www.solarsystemscope.com/textures/)，经 [astrabros](https://github.com/astrabros/solarsystem-textures) 与 [GemB1123](https://github.com/GemB1123/gemb-planet-textures) 获取，已针对球面投影、光照和云层合成调整。贴图与 Open-Meteo 天气数据按 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。
- [Natural Earth](https://www.naturalearthdata.com/) 提供公有领域地理数据。[NASA](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)、[Mars24](https://www.giss.nasa.gov/tools/mars24/help/algorithm.html) 和 [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) 提供天体参数、算法参考与核验样本。
- 使用 React、TypeScript、Vite、Capacitor 和 Electron 构建。界面图标来自 [Lucide](https://lucide.dev/)，拉丁字体来自 [Inter](https://rsms.me/inter/)。详见[第三方许可](LICENSES/)。
