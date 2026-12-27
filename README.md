# Orbit Weather · 星际天气

**English** · [简体中文](README.zh-CN.md)

[![Latest release](https://img.shields.io/github/v/release/meanfan/orbit-weather?label=Release)](https://github.com/meanfan/orbit-weather/releases/latest)
[![Build](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml/badge.svg)](https://github.com/meanfan/orbit-weather/actions/workflows/packages.yml)
[![Code license MITNC-1.0](https://img.shields.io/badge/code-MITNC--1.0-red)](LICENSE)

Check the weather at home, then watch the Sun set over Valles Marineris on Mars. Orbit Weather lets you explore all eight planets and the Moon on a 3D globe. Earth forecasts come from Open-Meteo. The other eight worlds use educational climate models.

[Download the latest release](https://github.com/meanfan/orbit-weather/releases/latest) · [Report an issue](https://github.com/meanfan/orbit-weather/issues)

**English and Simplified Chinese** are built in. Orbit Weather follows your system language by default. Choose **Settings → Language** to override it. Your preference is saved on this device and works offline.

## Screenshots

[![Widescreen Mars forecast for Valles Marineris](docs/images/wide-en.jpg)](docs/images/wide-en.jpg)

[View the widescreen 3D location picker](docs/images/picker-en.jpg)

<p align="center">
  <img src="docs/images/mars-en.jpg" width="24%" alt="A crescent Mars above Valles Marineris">
  <img src="docs/images/planets-en.jpg" width="24%" alt="Choose a planet or the Moon">
  <img src="docs/images/earth-en.jpg" width="24%" alt="A rainy day in Beijing on the Earth globe">
  <img src="docs/images/forecast-en.jpg" width="24%" alt="Weekly forecast and weather readings against falling snow">
</p>

The mobile Earth screenshots use sample weather to illustrate rain and snow.

## Downloads

| Platform | Download | Choose this for |
| --- | --- | --- |
| Android | [APK](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-android.apk) | Android 7 or later |
| Windows | [EXE](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-win-x64.exe) | 64-bit Intel or AMD PCs |
| macOS | [Apple silicon DMG](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-mac-arm64.dmg) · [Intel DMG](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-mac-x64.dmg) | Check the chip in About This Mac |
| iOS and iPadOS | [IPA](https://github.com/meanfan/orbit-weather/releases/latest/download/OrbitWeather-ios.ipa) | Developer package for iOS 15 or later. Device provisioning is required. |

[SHA-256 checksums](https://github.com/meanfan/orbit-weather/releases/latest/download/SHA256SUMS.txt) · [All releases and installation notes](https://github.com/meanfan/orbit-weather/releases)

## Explore a world

1. Choose **Switch planet**, or press **Ctrl / ⌘ + K**. Search for a planet or landmark in either language, rotate the globe and tap a point, or enter decimal coordinates. East and north are positive.
2. Select **View weather**. Mark a spot with the star to save it.
3. Scroll through the next 24 hours or expand a day in the seven-day outlook. Tap an hour to preview its lighting and weather. Select **Back to now** or press **Esc** to return.
4. Use **Show day–night boundary** to center the day–night boundary. Moving the camera or scrolling preserves the time and the sunlight at each location.

Clouds, rain, snow and drifting sand move behind the entire forecast. **Settings** includes units and reduced motion. Android also offers transparent system bars and immersive fullscreen.

### Map your Earth location

Tap the navigation arrow below the globe for an immediate forecast. In the location picker, select **Use my location** on Earth or **Map my Earth location** on another world. Check the coordinates and select **View weather**. Manual entry and globe selection also work without location access.

Earth uses the coordinates from your device. On other worlds, **Mapped point** keeps your latitude and adjusts longitude to match local apparent solar time at the instant of mapping. This accounts for the retrograde rotation of Venus and Uranus. It is a simulated correspondence. Daylight still depends on the season and sunlight on that world.

Location access is a one-time request when you tap the button. Switching worlds reuses the same fix in this session until you pick another spot manually. Previewing forecast hours keeps the pin fixed. Tap again for a new fix. Conversion runs on your device and only the selected point is saved. Browser geolocation requires HTTPS or localhost.

### Optional settings

These preferences are off by default and saved on your device.

- **Keep screen on** prevents automatic screen dimming while Orbit Weather is visible on Android, iOS and supported mobile browsers. It uses more battery.
- **Enhanced effects** adds heat shimmer, frost and stronger gusts across the forecast. Earth uses Open-Meteo’s apparent temperature when available. Other worlds use modeled temperatures. Reduced motion keeps the scene still.
- Turn on **Survival tips** to see **Planetary colonization** advice for the selected hour, individual readings and expanded daily forecasts. These fictional tips cover topics like airlock maintenance and power reserves for life support. For entertainment only.

## Data and privacy

- **Earth** uses [Open-Meteo](https://open-meteo.com/) gridded forecasts and [geocoding](https://open-meteo.com/en/docs/geocoding-api) with GeoNames data. The app refreshes forecasts every 15 minutes. Check the provider's terms before commercial use.
- **Other worlds** use approximate temperatures, pressures and winds based on location, illumination and planetary parameters. Mars uses a roughly 24-hour, 39-minute sol. Gas and ice giants use the 1-bar reference level. These estimates are for exploration and should not guide safety decisions.
- **Daylight** follows orbital and rotation calculations from [Astronomy Engine](https://github.com/cosinekitty/astronomy). The clock refreshes every 15 seconds. Cloud maps, night lights and scenery are illustrative. The model omits refraction, terrain shadows and eclipses.
- **Offline use** is available after initial caching. The last Earth forecast for the same place can be reused for an hour. Otherwise, offline estimates are labeled **Offline estimate**. Favorites and preferences stay on the device. Weather and search requests send coordinates or search terms to the data provider.

## Run locally

Use Node.js 24.5 or later with npm.

```sh
git clone https://github.com/meanfan/orbit-weather.git
cd orbit-weather
npm ci
npm run dev
```

Open the URL shown by Vite. For a production preview, run `npm run build` and `npm run preview -- --port 4173 --strictPort`. Serve `dist/` at the root of an HTTPS site for installation and offline support.

| Task | Command |
| --- | --- |
| Unit tests | `npm test` |
| Browser checks with the preview running | `npm run test:language`, `npm run test:scene`, `npm run test:ui`, `npm run test:offline` |
| Sync Capacitor projects | `npm run sync:android` or `npm run sync:ios` |
| Package Electron desktop apps | `npm ci --prefix desktop`, then `npm run dmg` on macOS or `npm run exe` on Windows |

Browser checks use Chromium. Set `CHROME_PATH` or `APP_URL` to override the defaults. The UI and offline checks require access to Open-Meteo. Native builds use JDK 21 and Android SDK 36, or Xcode 26 on macOS.

## Credits and license

The application code uses the [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE). It permits commercial use, modification and redistribution by parties outside the exclusions in Section 2. The exclusions cover Anthropic, PBC and the related parties and systems defined there. Copies must retain the copyright and permission notices and Section 2. Redistributed and derivative works remain subject to Section 2.

Read the full license and third-party notices offline under **Settings → Data and sources → Licenses**.

Releases [v1.0.0](https://github.com/meanfan/orbit-weather/blob/v1.0.0/LICENSE) and [v1.1.0](https://github.com/meanfan/orbit-weather/blob/v1.1.0/LICENSE) retain their original MIT terms. Third-party materials retain their own licenses.

- Planet textures from [Solar System Scope](https://www.solarsystemscope.com/textures/) via [astrabros](https://github.com/astrabros/solarsystem-textures) and [GemB1123](https://github.com/GemB1123/gemb-planet-textures), adapted for projection, lighting and cloud compositing. Textures and Open-Meteo weather data are used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [Natural Earth](https://www.naturalearthdata.com/) provides public-domain geographic data. [NASA](https://nssdc.gsfc.nasa.gov/planetary/factsheet/), [Mars24](https://www.giss.nasa.gov/tools/mars24/help/algorithm.html) and [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/) provide planetary references and validation samples.
- Built with React, TypeScript, Vite, Capacitor and Electron. Icons by [Lucide](https://lucide.dev/) and Latin typography by [Inter](https://rsms.me/inter/). See [third-party notices](LICENSES/).
