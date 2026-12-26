import { createCanvas, loadImage } from '@napi-rs/canvas'
import { readFileSync, writeFileSync, readdirSync } from 'node:fs'
const vector = readFileSync('public/mark.svg', 'utf8').replace('<svg ', '<svg width="1024" height="1024" ')
const logo = await loadImage(Buffer.from(vector))
const android = 'android/app/src/main/res'
const ios = 'ios/App/App/Assets.xcassets'
function icon(file, w, h = w, proportion = 0.72, clear = false, radius = 0) {
  const canvas = createCanvas(w, h),
    ctx = canvas.getContext('2d')
  if (!clear) {
    ctx.fillStyle = '#0b111f'
    ctx.beginPath()
    ctx.roundRect(0, 0, w, h, radius)
    ctx.fill()
  }
  const size = Math.min(w, h) * proportion
  ctx.drawImage(logo, (w - size) / 2, (h - size) / 2, size, size)
  writeFileSync(file, canvas.toBuffer('image/png'))
}
for (const [name, density] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  const dir = android + '/mipmap-' + name
  icon(dir + '/ic_launcher.png', 48 * density)
  icon(dir + '/ic_launcher_round.png', 48 * density, 48 * density, 0.72, false, 24 * density)
  icon(dir + '/ic_launcher_foreground.png', 108 * density, 108 * density, 0.56, true)
}
for (const dir of readdirSync(android).filter((d) => d === 'drawable' || /^drawable-(land|port)/.test(d))) {
  const dest = android + '/' + dir + '/splash.png'
  const bytes = readFileSync(dest)
  icon(dest, bytes.readUInt32BE(16), bytes.readUInt32BE(20), 0.24)
}
icon(ios + '/AppIcon.appiconset/AppIcon-512@2x.png', 1024)
for (const entry of JSON.parse(readFileSync(ios + '/Splash.imageset/Contents.json', 'utf8')).images)
  icon(ios + '/Splash.imageset/' + entry.filename, 2732, 2732, 0.16)
icon('desktop/icon.png', 1024, 1024, 0.72, false, 210)
