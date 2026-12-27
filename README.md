# 星际天气

中文跨端天气应用，可在桌面、平板和手机浏览器中运行。项目采用 React、TypeScript、Vite 和 Canvas，使用正交投影渲染可交互的三维球面，无需独立显卡。首次进入默认显示火星的水手峡谷。

## 下载与安装

[![Native packages](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml/badge.svg)](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml)

登录 GitHub 后，打开 [Native packages](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml)，选择最近一次构建，在页面底部的 **Artifacts** 下载对应系统的压缩包。每份包含安装包和 SHA256SUMS.txt，保留 14 天。公开仓库的构建产物对有读取权限的用户开放。

| 系统 | 下载项 | 默认签名和安装限制 |
| --- | --- | --- |
| Android 7 及以上 | OrbitWeather-Android-APK | 安装带测试签名的 Release APK。每次使用临时密钥，跨构建更新可能需要先卸载旧版，这会清除本地数据。 |
| iOS / iPadOS 15 及以上 | OrbitWeather-iOS-IPA | 缺少证书时提供 unsigned IPA，供重新签名。普通设备需要有效的签名及匹配的描述文件。 |
| macOS | OrbitWeather-macOS-DMG | 分别提供 Apple Silicon 的 arm64 和 Intel 的 x64 镜像。使用本地临时签名，未经 Apple 公证，系统可能限制打开。 |
| Windows | OrbitWeather-Windows-EXE | x64 NSIS 安装程序。未做 Authenticode 签名，可能出现未知发布者提示。 |

推送 main、推送以 v 开头的标签或在 Actions 中选择 **Run workflow** 都会触发测试与四个并行打包任务。任务只上传构建产物，不会自动创建 Release 或提交应用商店。

### 可选的移动端签名

在仓库的 Settings → Secrets and variables → Actions 中使用 **New repository secret** 保存下列值。请勿把证书、密钥、密码或其 Base64 文本提交到仓库。配置后可手动重新运行工作流。某个平台的参数只填写一部分会令其打包任务报错，以免误发测试包。

- Android 使用 ANDROID_KEYSTORE_BASE64（JKS 或 PKCS12 文件的单行 Base64）、ANDROID_KEYSTORE_PASSWORD、ANDROID_KEY_ALIAS 和 ANDROID_KEY_PASSWORD。使用固定密钥后，保存并备份原始密钥以便持续更新。
- iOS 使用 IOS_CERTIFICATE_BASE64（含私钥的 p12 文件的单行 Base64）、IOS_CERTIFICATE_PASSWORD 和 IOS_PROFILE_BASE64（mobileprovision 文件的单行 Base64）。建议用包含目标设备的 Ad Hoc 描述文件和对应的 Apple Distribution 证书。描述文件需匹配应用 ID `com.meanfan.orbitweather`，证书与设备均须有效。请留意签名包中嵌入的描述文件可能含已注册设备的标识符，涉及私密设备时请在私有仓库打包。

### 本地构建原生应用

先在项目根目录执行 `npm ci`。移动端使用 Capacitor 并内置前端资源。桌面使用 Electron，加载本地应用资源。原生版直连 Open-Meteo，星球贴图随应用安装。

- Android 需要 JDK 21、Android SDK Platform 36、Build Tools 35.0.0 以及 ANDROID_HOME。运行 `npm run sync:android`、`(cd android && ./gradlew :app:assembleRelease)`、`bash scripts/apk.sh`。签名脚本适用于 Linux。GitHub Actions 的「Android system bars」工作流可手动在 Android 15 模拟器上验证透明显示、全屏隐藏、旋转和安全区。
- iOS 需要 macOS 和 Xcode 26，执行 `npm run sync:ios` 和 `bash scripts/ipa.sh`。也可以用 Xcode 打开 ios/App/App.xcodeproj 并选择开发团队。
- 桌面端先执行 `npm ci --prefix desktop`，再在 Windows 上执行 `npm run exe`，或在 macOS 上执行 `npm run dmg`。移动端输出位于 release，桌面端输出位于 desktop/release。

## 使用

1. 点击右上角「切换星球」，选择八大行星或月球。也可以按 Ctrl / ⌘ + K，搜索星球、地标或地球城市。
2. 拖动球面旋转，点击选点，再按「查看天气」。在首页直接点击球面会立即更新天气。点击地名或放大按钮可重新打开选点窗口。
3. 若要精确定位，可在选点窗口中输入十进制度数。北纬、东经为正，南纬、西经为负。地球支持设备定位，需浏览器授权。
4. 在首页点选「24 小时预报」中的时刻，查看温度、昼夜光影和天气背景。可横向滑动选择后半天。点击「回到现在」、再点一次所选时刻或按 Esc 即可退出预览。跨过午夜时，最高温和最低温切换为次日的数值。
5. 点击星球下方的「查看晨昏线」按钮可将镜头转向昼夜分界，再点一次回到选中位置。拖动首页星球后松手会短暂滑行，精确选点窗口会在松手时停住。
6. 点击日期展开温差等信息。星标按钮用于收藏和切换地点。设置中可切换摄氏、华氏、开尔文与风速单位。动态效果默认遵循系统的减少动态效果偏好，也可以选择「静态」关闭动画。
7. Android 默认使用透明状态栏和导航栏。打开「设置 → 系统栏 → 全屏隐藏」可同时隐藏两栏，从屏幕边缘向内滑动即可临时显示。切到「透明显示」可恢复常驻图标。选择会保存在设备上。
8. 在支持安装的浏览器里，使用「安装应用」或「添加到主屏幕」。iPhone 和 iPad 可在 Safari 的分享菜单中找到该选项。

## 本地运行

使用 Node.js 24.5 以上版本，在项目根目录执行以下命令。

```sh
npm ci
npm run dev
```

开发时访问终端显示的 Vite 地址。需要测试离线和安装时运行以下命令，然后访问 http://localhost:4173 。

```sh
npm run build
npm run preview -- --port 4173 --strictPort
```

构建产生的 dist 目录可发布至 HTTPS 站点根路径。请通过 Web 服务器打开。Vite 开发与预览服务提供两个只转发至 Open-Meteo 的接口，分别为 `/api/weather` 和 `/api/cities`。部署到纯静态服务器时，应用会自动尝试浏览器直连 Open-Meteo。设备定位和离线缓存要求安全上下文，包括 HTTPS 和 localhost。网页版可通过浏览器或可安装的 PWA 使用。

## 数据与适用范围

- 地球使用 [Open-Meteo](https://open-meteo.com/) 的逐时、当前及七日网格预报，地名搜索采用其 [Geocoding API](https://open-meteo.com/en/docs/geocoding-api) 与 GeoNames 数据。天气数据遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。默认使用非商业开放接口，商业部署请核对服务条款。预报网格与所选坐标可能有距离。
- 每 15 分钟尝试刷新地球天气。首次联网成功并完成资源缓存后，应用支持离线重开。离线优先使用同一位置近一小时内的最后一份已保存预报，其余情况显示「离线估算」。缓存只留一份地球预报。上次地点、偏好与收藏保存在当前浏览器，不会跨设备同步。天气查询会发送地球坐标，城市搜索会发送搜索词。
- 地外数据均为教育演示。参数参考 [NASA 行星资料](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)，按纬度、日照和简化的周期变化估算，不代表当地探测器测量值。火星参考 [Mars24 公式](https://www.giss.nasa.gov/tools/mars24/help/algorithm.html) 计算当地平太阳时、火星日与季节，以 24 个火星小时为一天。其余地外天体采用 UTC。水星和月球显示地表温度。巨行星使用 1 bar 参考气压层，风暴位置会漂移。
- 经纬度采用东经为正的约定。点击经纬度由可见半球投影反算，地名仅作近似参考。首页、选点窗口和缩略图共用 UTC 时刻，默认每 15 秒更新。拖动、缩放和列表滚动不会改变时刻。点选预报时刻会明确进入预览。即使气象接口离线，日照仍按设备时钟计算。
- [Astronomy Engine](https://github.com/cosinekitty/astronomy) 根据天体轨道和 IAU 自转参数计算太阳直射点。地球使用太阳视位置和格林尼治视恒星时。日夜判定按太阳中心相对球面地平线的高度计算，不计折射、地形和日食。模拟保留暗面细节以便选点。测试中包含 [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) 的独立参考坐标。
- 地球的云层、云影、海面反光和夜间灯光分层绘制。云纹随预报时刻平移，云图和夜灯贴图都不是实时观测。地表纹理的明暗梯度用于近似局部起伏。整页共用一层随当前或预览天气变化的动画背景。雨雪、云雾、雷暴、风沙等特效覆盖整个视口，滚动预报列表和展开日期不会改变天气。风速影响雨滴倾斜和沙尘运动，火星强风时会出现扬沙。地球沙尘效果依赖数据源提供相应天气码，Open-Meteo 的常规天气码通常不包含沙尘暴。星球相对尺寸、星空、云海和远山属于视觉效果，远山不对应选中位置的实际地形。

## 资源来源

- 星球贴图由 [Solar System Scope](https://www.solarsystemscope.com/textures/) 提供，通过 [astrabros 镜像](https://github.com/astrabros/solarsystem-textures) 和 [GemB1123 地球夜景镜像](https://github.com/GemB1123/gemb-planet-textures) 获取，依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。应用调整了球面投影、颜色、光照和云层合成。星空和应用图标资源可通过 `node scripts/sky.mjs` 重新生成。用 `node scripts/horizon.mjs` 可重新生成远山、雾气和云层纹理，日常编译使用已生成的静态资源。
- 离线地名来自 [Natural Earth](https://www.naturalearthdata.com/) 公有领域数据。脚本 `scripts/geo.mjs` 用其 110m 国家与 50m 城市 GeoJSON 提取压缩坐标和中文名称。边界精度有限。
- 界面图标采用 [Lucide](https://lucide.dev/)，拉丁字体采用 [Inter](https://rsms.me/inter/)。许可见 LICENSES 目录。

## 验证

`npm test` 检查投影往返换算、日期变更线、极区、地名、时区、模型范围、日照方向、火星时刻和单位。启动 4173 预览服务后，在另一个终端运行 `npm run test:scene`、`npm run test:ui` 和 `npm run test:offline`，使用 Playwright 验证桌面和手机视口及离线重开。默认浏览器为 /usr/bin/chromium，其他环境通过 CHROME_PATH 指定。APP_URL 可指定被测服务地址。场景测试使用固定天气样本，覆盖雨雪、雷暴、日照、跨日预览和减少动态效果。其余两个浏览器用例需要能够访问 Open-Meteo。
