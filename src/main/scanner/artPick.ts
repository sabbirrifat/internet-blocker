// Pure helpers that choose artwork files. Kept free of Electron imports so they can be unit-tested.

export interface ImageCandidate {
  path: string
  name: string
  width: number
  height: number
}

export interface SteamArt {
  cover?: string
  hero?: string
  header?: string
}

const area = (c: ImageCandidate): number => c.width * c.height

function best(cands: ImageCandidate[], test: (c: ImageCandidate) => boolean): ImageCandidate | undefined {
  return cands.filter(test).sort((a, b) => area(b) - area(a))[0]
}

/**
 * Steam keeps artwork either under well-known names (`library_600x900.jpg`, `library_hero.jpg`,
 * `header.jpg`, optionally prefixed with `<appid>_`) or, in newer clients, under hashed names.
 * Named files win; otherwise the picture's shape decides.
 */
export function pickSteamArt(cands: ImageCandidate[]): SteamArt {
  const named = (re: RegExp): ImageCandidate | undefined =>
    cands.filter((c) => re.test(c.name)).sort((a, b) => area(b) - area(a))[0]

  const cover =
    named(/(^|_)library_600x900(_2x)?\.(jpg|png|webp)$/i) ??
    named(/(^|_)library_capsule(_2x)?\.(jpg|png|webp)$/i) ??
    best(cands, (c) => c.width >= 200 && c.height / c.width >= 1.3 && c.height / c.width <= 1.7)
  const hero =
    named(/(^|_)library_hero(_2x)?\.(jpg|png|webp)$/i) ??
    best(cands, (c) => c.width >= 960 && c.width / c.height >= 2.6)
  const header =
    named(/(^|_)header(_2x)?\.(jpg|png|webp)$/i) ??
    best(cands, (c) => c.width >= 300 && c.width / c.height >= 1.9 && c.width / c.height <= 2.4)

  return { cover: cover?.path, hero: hero?.path, header: header?.path }
}

/**
 * Store packages ship each logo in several variants:
 * `Logo.png`, `Logo.scale-200.png`, `Logo.targetsize-256_altform-unplated.png`, ...
 * Picks the largest variant, preferring "unplated" (transparent) ones and skipping
 * high-contrast and light-theme variants.
 */
export function choosePackageVariant(cands: ImageCandidate[]): string | undefined {
  const usable = cands.filter((c) => !/contrast-|lightunplated|_light/i.test(c.name))
  const pool = usable.length > 0 ? usable : cands
  const score = (c: ImageCandidate): number => c.width + (/altform-unplated/i.test(c.name) ? 1 : 0)
  return pool.sort((a, b) => score(b) - score(a))[0]?.path
}

/** File names that are variants of `base.ext` (case-insensitive). */
export function isVariantOf(fileName: string, base: string, ext: string): boolean {
  const f = fileName.toLowerCase()
  const b = base.toLowerCase()
  const e = ext.toLowerCase()
  return f === b + e || (f.startsWith(b + '.') && f.endsWith(e))
}
