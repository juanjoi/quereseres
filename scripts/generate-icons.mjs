// Generates the PWA icons in public/ without dependencies: a blue tile with
// three kanban columns. Run with `node scripts/generate-icons.mjs`.
import { writeFileSync } from 'node:fs'
import { crc32, deflateSync } from 'node:zlib'

const BG = [124, 58, 237]
const FG = [255, 255, 255]
const BARS = [
  { x: 0.2, top: 0.22, bottom: 0.78 },
  { x: 0.43, top: 0.22, bottom: 0.64 },
  { x: 0.66, top: 0.22, bottom: 0.5 },
]
const BAR_WIDTH = 0.14

function insideRoundedRect(x, y, radius) {
  const cx = Math.min(Math.max(x, radius), 1 - radius)
  const cy = Math.min(Math.max(y, radius), 1 - radius)
  return (x - cx) ** 2 + (y - cy) ** 2 <= radius ** 2
}

function insideBar(x, y) {
  return BARS.some(({ x: left, top, bottom }) => {
    const r = BAR_WIDTH / 2
    if (x < left || x > left + BAR_WIDTH) return false
    const cx = left + r
    if (y >= top + r && y <= bottom - r) return true
    const cy = y < top + r ? top + r : bottom - r
    return (x - cx) ** 2 + (y - cy) ** 2 <= r ** 2
  })
}

/** Colour of a point in unit coordinates, or null if transparent. */
function sample(x, y, { maskable, rounded }) {
  if (rounded && !insideRoundedRect(x, y, 0.22)) return null
  // Maskable icons keep the content inside the central 80% safe zone.
  const scale = maskable ? 0.72 : 1
  const u = (x - 0.5) / scale + 0.5
  const v = (y - 0.5) / scale + 0.5
  return insideBar(u, v) ? FG : BG
}

function render(size, options) {
  const ss = 4
  const rows = []
  for (let py = 0; py < size; py++) {
    const row = Buffer.alloc(1 + size * 4)
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0, a = 0
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const colour = sample((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size, options)
          if (colour) {
            r += colour[0]
            g += colour[1]
            b += colour[2]
            a++
          }
        }
      }
      const offset = 1 + px * 4
      if (a > 0) {
        row[offset] = Math.round(r / a)
        row[offset + 1] = Math.round(g / a)
        row[offset + 2] = Math.round(b / a)
      }
      row[offset + 3] = Math.round((a / (ss * ss)) * 255)
    }
    rows.push(row)
  }
  return png(size, Buffer.concat(rows))
}

function png(size, raw) {
  const chunk = (type, data) => {
    const length = Buffer.alloc(4)
    length.writeUInt32BE(data.length)
    const body = Buffer.concat([Buffer.from(type), data])
    const crc = Buffer.alloc(4)
    crc.writeUInt32BE(crc32(body))
    return Buffer.concat([length, body, crc])
  }
  const header = Buffer.alloc(13)
  header.writeUInt32BE(size, 0)
  header.writeUInt32BE(size, 4)
  header[8] = 8 // bit depth
  header[9] = 6 // RGBA
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const out = new URL('../public/', import.meta.url)
writeFileSync(new URL('icon-192.png', out), render(192, { rounded: true }))
writeFileSync(new URL('icon-512.png', out), render(512, { rounded: true }))
writeFileSync(new URL('icon-maskable-512.png', out), render(512, { maskable: true }))
writeFileSync(new URL('apple-touch-icon.png', out), render(180, {}))

const bars = BARS.map(({ x, top, bottom }) =>
  `<rect x="${x * 64}" y="${top * 64}" width="${BAR_WIDTH * 64}" height="${(bottom - top) * 64}" rx="${BAR_WIDTH * 32}" fill="#fff"/>`,
).join('')
writeFileSync(
  new URL('favicon.svg', out),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#7c3aed"/>${bars}</svg>\n`,
)
console.log('Icons written to public/')
