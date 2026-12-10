// Light-only palette and message style built from a customer's brand colors.
import type { ThemeColors, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'

export type Brand = {
  /** The brand's main color, six-digit hex. */
  primary: string
  /** A second brand color, if the site has one. */
  secondary?: string
  /** The color for links and highlights, if it differs from primary. */
  accent?: string
}

type Hsl = { h: number; s: number; l: number }

const HEX = /^#[0-9a-fA-F]{6}$/

export const isHex = (value: unknown): value is string =>
  typeof value === 'string' && HEX.test(value)

const toHsl = (hex: string): Hsl => {
  const r = parseInt(hex.slice(1, 3), 16) / 255
  const g = parseInt(hex.slice(3, 5), 16) / 255
  const b = parseInt(hex.slice(5, 7), 16) / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) {
    return { h: 0, s: 0, l }
  }
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  let h: number
  if (max === r) {
    h = (g - b) / d + (g < b ? 6 : 0)
  } else if (max === g) {
    h = (b - r) / d + 2
  } else {
    h = (r - g) / d + 4
  }

  return { h: h * 60, s, l }
}

const toHex = ({ h, s, l }: Hsl): `#${string}` => {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  const part = (n: number) =>
    Math.round(Math.max(0, Math.min(1, f(n))) * 255)
      .toString(16)
      .padStart(2, '0')

  return `#${part(0)}${part(8)}${part(4)}`
}

export type Palette = {
  colors: ThemeColors
  style: ThemeStyle
  problems: string[]
  /** Page color, used behind the backdrop drawing. */
  page: string
}

export const buildPalette = (name: string, brand: Brand): Palette => {
  const base = toHsl(brand.primary)
  // A gray brand (black, white, silver) gets neutral surfaces.
  const tint = base.s < 0.08 ? 0 : Math.min(base.s, 0.45) * 0.55
  const surface = (l: number) => toHex({ h: base.h, s: tint, l })
  const ink = (l: number) => toHex({ h: base.h, s: Math.min(tint * 1.4, 0.3), l })

  const page = surface(0.935)
  const card = surface(0.962)
  const panel = surface(0.985)
  const text = ink(0.13)
  const textSecondary = ink(0.3)
  const textMuted = ink(0.4)

  const accent = brand.accent ?? brand.primary
  const second = brand.secondary ?? toHex({ h: (base.h + 150) % 360, s: Math.max(base.s, 0.35), l: 0.42 })

  const { theme, problems } = makeColors({
    label: `Customer: ${name}`,
    id: 'customer-theme',
    only: 'light',
    roles: { accent, pro: second, danger: '#b3392f', success: '#2e7d4a', warning: '#a86f14' },
    light: {
      gray: {
        anchors: {
          'surface-0': page,
          'surface-1': card,
          'surface-2': panel,
          'surface-3': panel,
          'text-primary': text,
          'text-secondary': textSecondary,
          'text-muted': textMuted,
        },
      },
    },
  })

  const brandHsl = toHsl(accent)
  const bubble = toHex({ h: brandHsl.h, s: Math.min(brandHsl.s, 0.6) * 0.6, l: 0.93 })
  const edge = toHex({ h: brandHsl.h, s: Math.min(brandHsl.s, 0.7), l: Math.min(brandHsl.l, 0.55) })

  // Nearly opaque rows, so words stay legible over the drawing.
  const style: ThemeStyle = {
    UserMessage: {
      color: text,
      backgroundColor: `${bubble}f5`,
      borderColor: `${edge}55`,
      borderWidth: 1,
      radius: 14,
      padding: 12,
    },
    AssistantMessage: {
      color: text,
      backgroundColor: `${panel}f0`,
      borderColor: `${edge}26`,
      borderWidth: 1,
      radius: 14,
      paddingX: 16,
      paddingY: 12,
    },
    ToolUse: { color: textSecondary, backgroundColor: `${card}eb`, radius: 8, paddingX: 8 },
  }

  return { colors: theme, style, problems, page }
}
