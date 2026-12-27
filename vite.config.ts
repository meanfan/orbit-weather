import { defineConfig, type Connect } from 'vite'
import react from '@vitejs/plugin-react'
import { geocodeURL, weatherURL } from './src/meteo'

const relay: Connect.NextHandleFunction = async (req, res, next) => {
  const { pathname, searchParams: params } = new URL(req.url || '/', 'http://localhost')
  if (pathname !== '/api/weather' && pathname !== '/api/cities') return next()
  res.setHeader('Cache-Control', 'no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const name = params.get('name')?.trim()
  const lat = params.get('lat'),
    lon = params.get('lon')
  let url: string | undefined
  if (pathname === '/api/weather' && lat && lon && Math.abs(+lat) <= 90 && Math.abs(+lon) <= 180)
    url = weatherURL((+lat).toFixed(4), (+lon).toFixed(4))
  if (pathname === '/api/cities' && name && name.length <= 100)
    url = geocodeURL(name, params.get('language') === 'en' ? 'en' : 'zh')
  if (req.method !== 'GET' || !url) {
    res.statusCode = 400
    res.end('{}')
    return
  }
  try {
    const result = await fetch(url, { signal: AbortSignal.timeout(6500) })
    res.statusCode = result.status
    res.end(JSON.stringify(await result.json()))
  } catch {
    res.statusCode = 502
    res.end('{}')
  }
}

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'open-meteo-relay',
      configureServer(server) {
        server.middlewares.use(relay)
      },
      configurePreviewServer(server) {
        server.middlewares.use(relay)
      },
    },
  ],
})
