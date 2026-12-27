const { app, BrowserWindow, session, shell, protocol, dialog } = require('electron')
const { join } = require('node:path')
const { readFile } = require('node:fs/promises')

const origin = 'orbit://weather'
const external = new Set([
  'open-meteo.com',
  'nssdc.gsfc.nasa.gov',
  'www.giss.nasa.gov',
  'www.naturalearthdata.com',
  'www.solarsystemscope.com',
  'creativecommons.org',
])
const types = {
  html: 'text/html; charset=utf-8',
  js: 'text/javascript',
  css: 'text/css',
  webp: 'image/webp',
  png: 'image/png',
  svg: 'image/svg+xml',
  jpg: 'image/jpeg',
  woff2: 'font/woff2',
  webmanifest: 'application/manifest+json',
}
protocol.registerSchemesAsPrivileged([
  { scheme: 'orbit', privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true } },
])

async function loadResource(request) {
  const url = new URL(request.url)
  const file = url.pathname === '/' ? 'index.html' : url.pathname.slice(1)
  const mime = types[file.split('.').pop()]
  if (url.host !== 'weather' || !mime || !/^(?:(?:assets|maps)\/)?[a-z0-9_-]+\.[a-z0-9]+$/i.test(file))
    return new Response(null, { status: 404 })
  try {
    const payload = await readFile(join(__dirname, 'www', file))
    return new Response(payload, {
      headers: {
        'Content-Type': mime,
        'Content-Security-Policy':
          "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com; object-src 'none'; base-uri 'none'",
      },
    })
  } catch {
    return new Response(null, { status: 404 })
  }
}
const chinese = () => /^zh(?:-|$)/i.test(app.getLocale())
function openWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 920,
    minWidth: 375,
    minHeight: 540,
    title: chinese() ? '星际天气' : 'Orbit Weather',
    backgroundColor: '#070a11',
    autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true },
  })
  win.webContents.setWindowOpenHandler(({ url }) => {
    const target = new URL(url)
    if (target.protocol === 'https:' && external.has(target.hostname)) void shell.openExternal(target.href)
    return { action: 'deny' }
  })
  win.webContents.on('will-navigate', (event) => event.preventDefault())
  void win.loadURL(origin + '/')
}
app.whenReady().then(() => {
  protocol.handle('orbit', loadResource)
  session.defaultSession.setPermissionRequestHandler(async (wc, permission, answer) => {
    if (permission !== 'geolocation' || !wc?.getURL().startsWith(origin + '/')) return answer(false)
    const { response } = await dialog.showMessageBox({
      type: 'question',
      message: chinese()
        ? '允许星际天气获取一次当前位置，用于查询当地天气或换算其他星球上的位置吗？'
        : 'Allow Orbit Weather to use your location once for local weather or to map a point on another planet?',
      buttons: chinese() ? ['取消', '允许'] : ['Cancel', 'Allow'],
      defaultId: 0,
      cancelId: 0,
    })
    answer(response === 1)
  })
  openWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openWindow()
  })
})
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
