const fs = require('fs')
const path = require('path')

const OUT_DIR = path.join(__dirname, 'src', 'assets', 'banners')

const BANNERS = [
  {
    file: 'banner-everyday.jpg',
    // Unsplash photo-1523275335684-37898b6baf30 — wristwatch product shot (Unsplash License, free to use)
    url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=1600&q=80',
    label: 'everyday essentials',
  },
  {
    file: 'banner-electronics.jpg',
    // Unsplash photo-1505740420928-5e560c06d30e — headphones product shot (Unsplash License, free to use)
    url: 'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=1600&q=80',
    label: 'electronics & cameras',
  },
  {
    file: 'banner-outdoor.jpg',
    // Unsplash photo-1485965120184-e220f721d03e — bicycle lifestyle (Unsplash License, free to use)
    url: 'https://images.unsplash.com/photo-1485965120184-e220f721d03e?auto=format&fit=crop&w=1600&q=80',
    label: 'outdoor & bikes',
  },
  {
    file: 'banner-camera.jpg',
    // Unsplash photo-1516035069371-29a1b244cc32 — camera (Unsplash License, free to use)
    url: 'https://images.unsplash.com/photo-1516035069371-29a1b244cc32?auto=format&fit=crop&w=1600&q=80',
    label: 'cameras & gadgets',
  },
]

async function main() {
  fs.mkdirSync(OUT_DIR, { recursive: true })
  for (const b of BANNERS) {
    const res = await fetch(b.url, { redirect: 'follow' })
    if (!res.ok) throw new Error(`HTTP ${res.status} for ${b.label}: ${b.url}`)
    const buf = Buffer.from(await res.arrayBuffer())
    const isJpeg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8
    if (!isJpeg) throw new Error(`Expected JPEG bytes for ${b.label}, got ${buf.length} bytes`)
    const dest = path.join(OUT_DIR, b.file)
    fs.writeFileSync(dest, buf)
    console.log(`${b.file}: ${(buf.length / 1024).toFixed(1)} KB (JPEG verified)`)
  }
  console.log('BANNERS DOWNLOADED')
}

main().catch((e) => {
  console.error('DOWNLOAD FAILED:', e.message)
  process.exit(1)
})
