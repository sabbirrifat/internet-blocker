import { createHash } from 'node:crypto'
import { promises as fs } from 'node:fs'
import { basename, dirname, extname, join } from 'node:path'
import { app, nativeImage, net, type NativeImage } from 'electron'
import { imageSizeFromFile } from 'image-size/fromFile'
import { choosePackageVariant, isVariantOf, pickSteamArt, type ImageCandidate, type SteamArt } from './artPick'

const IMAGE_EXT = /\.(jpe?g|png|webp)$/i

function cacheDir(kind: 'icons' | 'art'): string {
  return join(app.getPath('userData'), 'cache', kind)
}

async function exists(p: string): Promise<boolean> {
  try {
    await fs.access(p)
    return true
  } catch {
    return false
  }
}

async function measure(path: string): Promise<ImageCandidate | null> {
  try {
    const dim = await imageSizeFromFile(path)
    if (!dim.width || !dim.height) return null
    return { path, name: basename(path), width: dim.width, height: dim.height }
  } catch {
    return null
  }
}

// ---------------------------------------------------------------------------
// Steam

export async function findSteamArt(steamPath: string, appId: string): Promise<SteamArt> {
  const root = join(steamPath, 'appcache', 'librarycache')
  const files: string[] = []
  // Legacy layout: <appid>_library_600x900.jpg etc. at the top level.
  for (const name of [
    `${appId}_library_600x900_2x.jpg`,
    `${appId}_library_600x900.jpg`,
    `${appId}_library_hero.jpg`,
    `${appId}_header.jpg`
  ]) {
    const p = join(root, name)
    if (await exists(p)) files.push(p)
  }
  // Newer layout: librarycache/<appid>/... with named or hashed files, possibly in sub-folders.
  const dir = join(root, appId)
  const walk = async (d: string, depth: number): Promise<void> => {
    let entries: import('node:fs').Dirent[]
    try {
      entries = await fs.readdir(d, { withFileTypes: true })
    } catch {
      return
    }
    for (const e of entries) {
      const full = join(d, e.name)
      if (e.isDirectory() && depth < 2) await walk(full, depth + 1)
      else if (e.isFile() && IMAGE_EXT.test(e.name)) files.push(full)
    }
  }
  await walk(dir, 0)
  const cands = (await Promise.all(files.map(measure))).filter((c): c is ImageCandidate => c !== null)
  return pickSteamArt(cands)
}

const STEAM_CDN = [
  'https://shared.steamstatic.com/store_item_assets/steam/apps',
  'https://cdn.cloudflare.steamstatic.com/steam/apps'
]

/** Downloads (once) Steam artwork that is not cached locally. */
export async function fetchSteamCdnArt(appId: string, kind: 'cover' | 'hero'): Promise<string | null> {
  const dir = cacheDir('art')
  const file = join(dir, `steam-${appId}-${kind}.jpg`)
  const missing = join(dir, `steam-${appId}-${kind}.missing`)
  if (await exists(file)) return file
  if (await exists(missing)) return null
  await fs.mkdir(dir, { recursive: true })
  const name = kind === 'cover' ? 'library_600x900.jpg' : 'library_hero.jpg'
  for (const base of STEAM_CDN) {
    try {
      const res = await net.fetch(`${base}/${appId}/${name}`)
      if (!res.ok) continue
      const buf = Buffer.from(await res.arrayBuffer())
      if (buf.length < 1024) continue
      await fs.writeFile(file, buf)
      return file
    } catch {
      /* try the next mirror */
    }
  }
  await fs.writeFile(missing, '')
  return null
}

// ---------------------------------------------------------------------------
// Store packages

/** Resolves a manifest logo path (e.g. `Assets\Logo.png`) to its best scale/targetsize variant. */
export async function resolvePackageImage(installLocation: string, rel: string | undefined | null): Promise<string | undefined> {
  if (!rel) return undefined
  const full = join(installLocation, rel)
  const dir = dirname(full)
  const ext = extname(full)
  const base = basename(full, ext)
  let names: string[]
  try {
    names = await fs.readdir(dir)
  } catch {
    return undefined
  }
  const variants = names.filter((n) => isVariantOf(n, base, ext)).map((n) => join(dir, n))
  const cands = (await Promise.all(variants.map(measure))).filter((c): c is ImageCandidate => c !== null)
  return choosePackageVariant(cands)
}

// ---------------------------------------------------------------------------
// Icons

/** Crops fully transparent borders, so small icons inside a 256px canvas fill their card. */
function trimTransparent(img: NativeImage): NativeImage {
  const { width, height } = img.getSize()
  if (width === 0 || height === 0) return img
  const bmp = img.toBitmap() // BGRA
  let minX = width
  let minY = height
  let maxX = -1
  let maxY = -1
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (bmp[(y * width + x) * 4 + 3] > 12) {
        if (x < minX) minX = x
        if (x > maxX) maxX = x
        if (y < minY) minY = y
        if (y > maxY) maxY = y
      }
    }
  }
  if (maxX < 0) return img
  const w = maxX - minX + 1
  const h = maxY - minY + 1
  if (w >= width - 2 && h >= height - 2) return img
  const side = Math.max(w, h)
  const cx = minX + w / 2
  const cy = minY + h / 2
  const x = Math.max(0, Math.round(cx - side / 2))
  const y = Math.max(0, Math.round(cy - side / 2))
  return img.crop({ x, y, width: Math.min(side, width - x), height: Math.min(side, height - y) })
}

/**
 * Returns a PNG file for an exe, .ico or image. Images are served as they are;
 * executables and icons are rendered through the Windows shell at 256px and cached.
 */
export async function iconFile(source: string): Promise<string | null> {
  if (IMAGE_EXT.test(source)) return (await exists(source)) ? source : null
  if (!(await exists(source))) return null
  let mtime = 0
  try {
    mtime = (await fs.stat(source)).mtimeMs
  } catch {
    /* ignore */
  }
  const key = createHash('sha1').update(`${source.toLowerCase()}|${mtime}|v2`).digest('hex')
  const dir = cacheDir('icons')
  const file = join(dir, `${key}.png`)
  if (await exists(file)) return file
  await fs.mkdir(dir, { recursive: true })

  let img: NativeImage | null = null
  try {
    img = await nativeImage.createThumbnailFromPath(source, { width: 256, height: 256 })
  } catch {
    img = null
  }
  if (!img || img.isEmpty()) {
    try {
      img = await app.getFileIcon(source, { size: 'large' })
    } catch {
      img = null
    }
  }
  if (!img || img.isEmpty()) return null
  await fs.writeFile(file, trimTransparent(img).toPNG())
  return file
}
