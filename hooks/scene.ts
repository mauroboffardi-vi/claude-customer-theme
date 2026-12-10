// Cleans the logo and scene SVGs and composes the backdrop: the scene,
// faded over the page color, and the logo pinned at the top left.

export type Piece = { viewBox: string; body: string; width: number; height: number }

const LIMIT = 55_000

const FORBIDDEN: [RegExp, string][] = [
  [/<image\b/i, 'an embedded raster <image> (redraw it as vector paths)'],
  [/<script\b/i, 'a <script>'],
  [/<foreignObject\b/i, 'a <foreignObject>'],
  [/href\s*=/i, 'an href or xlink:href (inline what <use> points at)'],
  [/@import|url\(\s*['"]?(?!#)/i, 'an external url() or @import'],
  [/<!\[CDATA\[/i, 'a CDATA section'],
  [/\son[a-z]+\s*=/i, 'an event attribute'],
]

const attr = (tag: string, name: string): string | undefined => {
  const match = new RegExp(`\\s${name}\\s*=\\s*["']([^"']*)["']`, 'i').exec(tag)

  return match?.[1]
}

const number = (value: string | undefined): number | undefined => {
  if (value === undefined || value.trim().endsWith('%')) {
    return undefined
  }
  const parsed = parseFloat(value)

  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined
}

/** Gives every id and class its own prefix, so the logo and scene never collide. */
const prefix = (body: string, p: string): string =>
  body
    .replace(/\sid\s*=\s*"([^"]+)"/g, (_m, id: string) => ` id="${p}${id}"`)
    .replace(/url\(\s*#([^)\s]+)\s*\)/g, (_m, id: string) => `url(#${p}${id})`)
    .replace(/\sclass\s*=\s*"([^"]+)"/g, (_m, names: string) =>
      ` class="${names.trim().split(/\s+/).map(n => p + n).join(' ')}"`,
    )
    .replace(/<style([^>]*)>([\s\S]*?)<\/style>/g, (_m, a: string, css: string) => {
      const scoped = css
        .replace(/\/\*[\s\S]*?\*\//g, '')
        .replace(/(^|[\s,{}>+~(])\.(-?[_a-zA-Z][\w-]*)/g, (_x, lead: string, n: string) => `${lead}.${p}${n}`)
        .replace(/(^|[\s,{}>+~(])#(-?[_a-zA-Z][\w-]*)(?=[^;{}]*\{)/g, (_x, lead: string, n: string) => `${lead}#${p}${n}`)
        .replace(/@keyframes\s+(-?[_a-zA-Z][\w-]*)/g, (_x, n: string) => `@keyframes ${p}${n}`)
        .replace(/animation(-name)?\s*:\s*([^;}]+)/g, (whole: string, _n: string, value: string) => {
          const names = new Set([...css.matchAll(/@keyframes\s+(-?[_a-zA-Z][\w-]*)/g)].map(k => k[1]))
          const swapped = value.replace(/-?[_a-zA-Z][\w-]*/g, word => (names.has(word) ? p + word : word))

          return whole.replace(value, swapped)
        })

      return `<style${a}>${scoped}</style>`
    })

/** Reads one SVG document into its viewBox and inner markup, or says what is wrong. */
export const readPiece = (source: string, label: string, p: string): Piece | string => {
  let text = source
    .replace(/<\?xml[\s\S]*?\?>/g, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<metadata[\s\S]*?<\/metadata>/gi, '')
    .replace(/<sodipodi:[\s\S]*?\/>/gi, '')
    .replace(/\s(inkscape|sodipodi):[\w-]+\s*=\s*"[^"]*"/gi, '')
    .replace(/\sxmlns:[\w-]+\s*=\s*"[^"]*"/gi, '')
  const open = /<svg\b[^>]*>/i.exec(text)
  const close = text.lastIndexOf('</svg>')
  if (open === null || close < 0) {
    return `${label}: not an <svg> document.`
  }
  const tag = open[0]
  let body = text.slice(open.index + tag.length, close)
  for (const [pattern, what] of FORBIDDEN) {
    if (pattern.test(body)) {
      return `${label}: holds ${what}. The backdrop takes pure vector SVG only.`
    }
  }
  const viewBox = attr(tag, 'viewBox')
  let width: number | undefined
  let height: number | undefined
  if (viewBox !== undefined) {
    const parts = viewBox.trim().split(/[\s,]+/).map(Number)
    const [, , w, h] = parts
    if (parts.length !== 4 || parts.some(n => !Number.isFinite(n)) || w === undefined || h === undefined || w <= 0 || h <= 0) {
      return `${label}: viewBox "${viewBox}" is not four positive sizes.`
    }
    width = w
    height = h
  } else {
    width = number(attr(tag, 'width'))
    height = number(attr(tag, 'height'))
    if (width === undefined || height === undefined) {
      return `${label}: give the <svg> a viewBox.`
    }
  }
  // Root presentation attributes (fill on <svg>) would be lost: keep them on a group.
  const keep = ['fill', 'stroke', 'fill-rule', 'clip-rule', 'style']
    .map(name => [name, attr(tag, name)] as const)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => ` ${name}="${value}"`)
    .join('')
  body = prefix(body.trim(), p)
  if (keep !== '') {
    body = `<g${keep}>${body}</g>`
  }

  return { viewBox: viewBox ?? `0 0 ${width} ${height}`, body, width, height }
}

export type Layout = {
  page: string
  /** How strongly the scene shows over the page, 0.15 to 0.8. */
  sceneOpacity: number
  /** Color of the card behind the logo; white when absent. */
  logoBackground?: string
  /** Logo position in CSS pixels from the window's top left. */
  logoX?: number
  logoY?: number
  /** How many of the scene's extra layers show: `lvl1` .. `lvl<level>`. */
  level?: number
}

/** The highest `lvlN` class the scene uses (after its S- prefix), 0 for none. */
export const levelsIn = (scene: Piece): number => {
  let most = 0
  for (const match of scene.body.matchAll(/S-lvl([1-9])\b/g)) {
    most = Math.max(most, Number(match[1]))
  }

  return most
}

/** Hides the layers above `level`. */
const levelStyle = (scene: Piece, level: number): string => {
  const hidden: string[] = []
  for (let n = Math.max(0, level) + 1; n <= levelsIn(scene); n += 1) {
    hidden.push(`.S-lvl${n}`)
  }

  return hidden.length > 0 ? `<style>${hidden.join(',')}{display:none}</style>` : ''
}

// Where the logo sits by default, in CSS pixels from the window's top left:
// the backdrop spans the whole window, so clear the desktop app's sidebar.
export const LOGO_DEFAULT = { x: 336, y: 72 }
const LOGO = { maxWidth: 200, maxHeight: 64, pad: 12 }

export const compose = (scene: Piece, logo: Piece, layout: Layout): string => {
  const aspect = logo.width / logo.height
  let w = LOGO.maxWidth
  let h = w / aspect
  if (h > LOGO.maxHeight) {
    h = LOGO.maxHeight
    w = h * aspect
  }
  const card = layout.logoBackground ?? '#ffffff'
  const x = layout.logoX ?? LOGO_DEFAULT.x
  const y = layout.logoY ?? LOGO_DEFAULT.y
  const round = (n: number) => Math.round(n * 10) / 10
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%">` +
    levelStyle(scene, layout.level ?? 0) +
    `<rect width="100%" height="100%" fill="${layout.page}"/>` +
    `<svg width="100%" height="100%" viewBox="${scene.viewBox}" preserveAspectRatio="xMidYMid slice" opacity="${layout.sceneOpacity}">${scene.body}</svg>` +
    `<rect x="${x}" y="${y}" width="${round(w + LOGO.pad * 2)}" height="${round(h + LOGO.pad * 2)}" rx="12" fill="${card}" fill-opacity="0.92"/>` +
    `<svg x="${x + LOGO.pad}" y="${y + LOGO.pad}" width="${round(w)}" height="${round(h)}" viewBox="${logo.viewBox}" preserveAspectRatio="xMinYMid meet">${logo.body}</svg>` +
    `</svg>`

  return svg
}

export const tooLong = (svg: string): string | undefined =>
  svg.length > LIMIT
    ? `The backdrop is ${svg.length} characters; keep logo and scene together under ${LIMIT}. Simplify the scene, or vectorize the logo with fewer colors and a larger speckle filter.`
    : undefined
