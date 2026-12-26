// Extract compact, coarse offline labels from Natural Earth (public domain).
// Input: ne_110m_admin_0_countries.geojson and ne_50m_populated_places.geojson.
import { readFileSync, writeFileSync } from 'node:fs'
const read = (f) => JSON.parse(readFileSync(f, 'utf8')).features
const [landFile, placesFile] = process.argv.slice(2)
const land = [],
  cities = []
const round = (n) => Math.round(n * 100)
for (const f of read(landFile)) {
  const polygons = f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [f.geometry.coordinates]
  for (const [loop] of polygons) {
    const xs = loop.map((p) => round(p[0])),
      ys = loop.map((p) => round(p[1]))
    const points = loop.flatMap(([x, y]) => [round(x), round(y)])
    land.push([
      f.properties.NAME_ZH || f.properties.NAME,
      Math.min(...xs),
      Math.max(...xs),
      Math.min(...ys),
      Math.max(...ys),
      points,
    ])
  }
}
for (const f of read(placesFile)) {
  const [x, y] = f.geometry.coordinates
  if (f.properties.NAME_ZH) cities.push([f.properties.NAME_ZH, round(x), round(y)])
}
writeFileSync('src/places.json', JSON.stringify({ cities, land }))
