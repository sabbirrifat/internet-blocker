import { describe, expect, it } from 'vitest'
import { choosePackageVariant, isVariantOf, pickSteamArt, type ImageCandidate } from '../src/main/scanner/artPick'
import { guessMainExe, nameScore } from '../src/main/scanner/executables'

const img = (name: string, width: number, height: number): ImageCandidate => ({ path: `C:\\art\\${name}`, name, width, height })

describe('pickSteamArt', () => {
  it('prefers well-known file names', () => {
    const art = pickSteamArt([
      img('a1b2c3.jpg', 600, 900),
      img('1091500_library_600x900.jpg', 300, 450),
      img('library_hero.jpg', 1920, 620),
      img('header.jpg', 460, 215)
    ])
    expect(art).toEqual({
      cover: 'C:\\art\\1091500_library_600x900.jpg',
      hero: 'C:\\art\\library_hero.jpg',
      header: 'C:\\art\\header.jpg'
    })
  })

  it('falls back to the picture shape for hashed file names', () => {
    const art = pickSteamArt([
      img('0f1e2d.jpg', 600, 900),
      img('9a8b7c.jpg', 3840, 1240),
      img('5d4c3b.jpg', 920, 430),
      img('logo.png', 640, 360)
    ])
    expect(art.cover).toBe('C:\\art\\0f1e2d.jpg')
    expect(art.hero).toBe('C:\\art\\9a8b7c.jpg')
    expect(art.header).toBe('C:\\art\\5d4c3b.jpg')
  })

  it('takes the largest of several matching pictures and ignores ones that are too small', () => {
    const art = pickSteamArt([img('small.jpg', 300, 450), img('big.jpg', 600, 900), img('tiny.jpg', 100, 150)])
    expect(art.cover).toBe('C:\\art\\big.jpg')
    expect(pickSteamArt([img('tiny.jpg', 100, 150)]).cover).toBeUndefined()
    expect(pickSteamArt([])).toEqual({ cover: undefined, hero: undefined, header: undefined })
  })
})

describe('Store logo variants', () => {
  it('picks the biggest transparent variant and skips contrast and light ones', () => {
    const pick = choosePackageVariant([
      img('Square44x44Logo.scale-100.png', 44, 44),
      img('Square44x44Logo.targetsize-256.png', 256, 256),
      img('Square44x44Logo.targetsize-256_altform-unplated.png', 256, 256),
      img('Square44x44Logo.targetsize-256_altform-lightunplated.png', 256, 256),
      img('Square44x44Logo.scale-400_contrast-black.png', 400, 400)
    ])
    expect(pick).toBe('C:\\art\\Square44x44Logo.targetsize-256_altform-unplated.png')
  })

  it('uses a contrast variant when that is all there is', () => {
    expect(choosePackageVariant([img('Logo.contrast-white_scale-100.png', 50, 50)])).toBe('C:\\art\\Logo.contrast-white_scale-100.png')
    expect(choosePackageVariant([])).toBeUndefined()
  })

  it('matches variant file names of a logo', () => {
    expect(isVariantOf('Logo.png', 'Logo', '.png')).toBe(true)
    expect(isVariantOf('logo.scale-200.png', 'Logo', '.png')).toBe(true)
    expect(isVariantOf('Logo.targetsize-48_altform-unplated.png', 'logo', '.PNG')).toBe(true)
    expect(isVariantOf('LogoWide.png', 'Logo', '.png')).toBe(false)
    expect(isVariantOf('Logo.scale-200.jpg', 'Logo', '.png')).toBe(false)
  })
})

describe('main exe guessing', () => {
  it('scores exact names highest and prefers shallow files', () => {
    expect(nameScore('C:\\Games\\Foo\\Foo.exe', 'Foo', 4)).toBe(100)
    expect(nameScore('C:\\Games\\Foo\\bin\\Foo.exe', 'Foo', 4)).toBe(92)
    expect(nameScore('C:\\Games\\Foo\\Bar.exe', 'Foo', 4)).toBe(0)
  })

  it('ignores version numbers and bitness in the program name', () => {
    expect(nameScore('C:\\Apps\\Acme Editor\\AcmeEditor.exe', 'Acme Editor 3.2.0', 4)).toBe(100)
    expect(nameScore('C:\\Apps\\7-Zip\\7zFM.exe', '7-Zip 23.01 (x64)', 4)).toBe(0)
  })

  it('picks the exe named like the program over helpers and installers', async () => {
    const files = [
      'C:\\Program Files (x86)\\Steam\\bin\\steam_monitor.exe',
      'C:\\Program Files (x86)\\Steam\\steam.exe',
      'C:\\Program Files (x86)\\Steam\\uninstall.exe',
      'C:\\Program Files (x86)\\Steam\\steamerrorreporter.exe'
    ]
    expect(await guessMainExe(files, 'Steam')).toBe('C:\\Program Files (x86)\\Steam\\steam.exe')
    expect(await guessMainExe([], 'Steam')).toBeUndefined()
  })
})
