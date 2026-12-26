import { chromium } from 'playwright-core'
const browser = await chromium.launch({
  executablePath: '/usr/bin/chromium',
  args: ['--no-sandbox', '--disable-gpu'],
})
const p = await browser.newPage()
p.on('pageerror', (e) => console.log(e.message))
p.on('console', (m) => m.type() === 'error' && console.log(m.text()))
await p.goto('http://localhost:5173')
for (const size of process.argv.slice(2)) {
  const [width, height] = size.split('x').map(Number)
  await p.setViewportSize({ width, height })
  await p.waitForTimeout(500)
  await p.screenshot({ path: 'design/' + size + '.png', fullPage: true })
}
await browser.close()
