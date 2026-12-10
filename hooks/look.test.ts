import { describe, expect, test } from 'claude-code/testing'

import { buildPalette } from './palette'
import { compose, levelsIn, readPiece, tooLong } from './scene'

const brands = {
  red: { primary: '#e2001a' },
  navy: { primary: '#003a70', secondary: '#00a3e0' },
  black: { primary: '#111111' },
  yellow: { primary: '#ffd200' },
  wine: { primary: '#6b1f3a', accent: '#a33a5a' },
}

describe('palette', () => {
  for (const [name, brand] of Object.entries(brands)) {
    test(`${name} paints on Desktop`, async () => {
      const { problems } = buildPalette(name, brand)
      expect(problems.filter(line => line.startsWith("Desktop won't paint"))).toEqual([])
    })
  }
})

describe('scene', () => {
  const logo = `<?xml version="1.0"?><!-- logo --><svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 300 100" fill="#e2001a"><style>.cls-1{fill:#e2001a}</style><defs><linearGradient id="g"><stop offset="0" stop-color="#000"/></linearGradient></defs><path class="cls-1" d="M0 0h300v100H0z" fill="url(#g)"/></svg>`
  const scene = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000"><style>.flake{animation:fall 20s linear infinite}@keyframes fall{to{transform:translateY(40px)}}</style><circle class="flake" cx="1400" cy="100" r="4" fill="#fff"/></svg>`

  test('pieces are prefixed and composed', async () => {
    const l = readPiece(logo, 'Logo', 'L-')
    const s = readPiece(scene, 'Scene', 'S-')
    expect(typeof l).toBe('object')
    expect(typeof s).toBe('object')
    if (typeof l === 'string' || typeof s === 'string') return
    expect(l.body).toContain('id="L-g"')
    expect(l.body).toContain('url(#L-g)')
    expect(l.body).toContain('.L-cls-1{')
    expect(l.body).toContain('class="L-cls-1"')
    expect(l.body.startsWith('<g fill="#e2001a">')).toBe(true)
    expect(s.body).toContain('animation:S-fall 20s')
    expect(s.body).toContain('@keyframes S-fall')
    expect(s.body).toContain('fill="#fff"')
    const svg = compose(s, l, { page: '#f3eeee', sceneOpacity: 0.45 })
    expect(tooLong(svg)).toBeUndefined()
    expect(svg).toContain('preserveAspectRatio="xMinYMid meet"')
  })

  test('raster logos are refused', async () => {
    const bad = readPiece('<svg viewBox="0 0 10 10"><image href="a.png"/></svg>', 'Logo', 'L-')
    expect(typeof bad).toBe('string')
  })

  test('context layers hide above the level', async () => {
    const s = readPiece('<svg viewBox="0 0 10 10"><g class="lvl1"/><g class="lvl3"/></svg>', 'Scene', 'S-')
    const l = readPiece('<svg viewBox="0 0 10 10"><path d="M0 0h1"/></svg>', 'Logo', 'L-')
    if (typeof s === 'string' || typeof l === 'string') throw new Error('bad piece')
    expect(levelsIn(s)).toBe(3)
    expect(compose(s, l, { page: '#ffffff', sceneOpacity: 0.5, level: 1 })).toContain('<style>.S-lvl2,.S-lvl3{display:none}</style>')
    expect(compose(s, l, { page: '#ffffff', sceneOpacity: 0.5, level: 3 })).not.toContain('display:none')
  })
})

import { helpFor } from './help'

describe('help', () => {
  test('picks the language from a setting or a locale', async () => {
    expect(helpFor('italiano')).toContain('Comandi')
    expect(helpFor(undefined, 'fi-FI')).toContain('Komennot')
    expect(helpFor('', 'de-DE')).toContain('Commands')
    expect(helpFor('Finnish', 'it-IT')).toContain('Komennot')
  })
})
