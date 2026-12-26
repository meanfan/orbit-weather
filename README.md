# 星际天气

中文跨端天气应用，可在桌面、平板和手机浏览器中运行。项目采用 React、TypeScript、Vite 和 Canvas，使用正交投影渲染可交互的三维球面，无需独立显卡。首次进入默认显示火星的水手峡谷。

## 使用

1. 点击右上角「切换星球」，选择八大行星或月球。也可以按 Ctrl / ⌘ + K，搜索星球、地标或地球城市。
2. 拖动球面旋转，点击选点，再按「查看天气」。在首页直接点击球面会立即更新天气。点击地名或放大按钮可重新打开选点窗口。
3. 若要精确定位，可在选点窗口中输入十进制度数。北纬、东经为正，南纬、西经为负。地球支持设备定位，需浏览器授权。
4. 横向滑动逐时预报查看后续时刻，点击日期展开温差等信息。星标按钮用于收藏和切换地点，设置中可切换摄氏、华氏、开尔文与风速单位。
5. 在支持安装的浏览器里，使用「安装应用」或「添加到主屏幕」。iPhone 和 iPad 可在 Safari 的分享菜单中找到该选项。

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

压缩包内含打包好的 dist 目录，可发布至 HTTPS 站点根路径。请通过 Web 服务器打开。Vite 开发与预览服务提供两个只转发至 Open-Meteo 的接口，分别为 `/api/weather` 和 `/api/cities`。部署到纯静态服务器时，应用会自动尝试浏览器直连 Open-Meteo。设备定位和离线缓存要求安全上下文，包括 HTTPS 和 localhost。跨端使用通过浏览器或可安装的 PWA 实现，未打包原生安装文件。

## 数据与适用范围

- 地球使用 [Open-Meteo](https://open-meteo.com/) 的逐时、当前及七日网格预报，地名搜索采用其 [Geocoding API](https://open-meteo.com/en/docs/geocoding-api) 与 GeoNames 数据。天气数据遵循 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)。默认使用非商业开放接口，商业部署请核对服务条款。预报网格与所选坐标可能有距离。
- 每 15 分钟尝试刷新地球天气。首次联网成功并完成资源缓存后，应用支持离线重开。离线优先使用同一位置近一小时内的最后一份已保存预报，其余情况显示「离线估算」。缓存只留一份地球预报。上次地点、偏好与收藏保存在当前浏览器，不会跨设备同步。天气查询会发送地球坐标，城市搜索会发送搜索词。
- 地外数据均为教育演示。参数参考 [NASA 行星资料](https://nssdc.gsfc.nasa.gov/planetary/factsheet/)，按纬度、日照和简化的周期变化估算，不代表当地探测器测量值。火星参考 [Mars24 公式](https://www.giss.nasa.gov/tools/mars24/help/algorithm.html) 计算当地平太阳时、火星日与季节，以 24 个火星小时为一天。其余地外天体采用 UTC，日照相位为近似值。水星和月球显示地表温度。巨行星使用 1 bar 参考气压层，风暴位置会漂移。
- 经纬度采用东经为正的约定。点击经纬度由可见半球投影反算，地名仅作近似参考。星球相对尺寸、相机光照、静态云层和星空为视觉展示。

## 资源来源

- 星球贴图由 [Solar System Scope](https://www.solarsystemscope.com/textures/) 提供，通过 [astrabros 镜像](https://github.com/astrabros/solarsystem-textures) 获取，依据 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) 使用。应用调整了球面投影、颜色、光照和云层合成。星空和应用图标资源可通过 `node scripts/sky.mjs` 重新生成。
- 离线地名来自 [Natural Earth](https://www.naturalearthdata.com/) 公有领域数据。脚本 `scripts/geo.mjs` 用其 110m 国家与 50m 城市 GeoJSON 提取压缩坐标和中文名称。边界精度有限。
- 界面图标采用 [Lucide](https://lucide.dev/)，拉丁字体采用 [Inter](https://rsms.me/inter/)。许可见 LICENSES 目录。

## 验证

`npm test` 检查投影往返换算、日期变更线、极区、地名、时区、模型范围和单位。启动 4173 预览服务后，在另一个终端运行 `npm run test:ui` 和 `npm run test:offline`，使用 Playwright 验证桌面和手机视口及离线重开。默认浏览器为 /usr/bin/chromium，其他环境通过 CHROME_PATH 指定。APP_URL 可指定被测服务地址。联网用例需要能够访问 Open-Meteo。
