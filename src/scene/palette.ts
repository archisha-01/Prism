import { clamp01, lerp } from './math'

/**
 * The four colours of one world, in order:
 * [main, accent, second accent, highlight]. Every pixel of a scene comes from
 * its palette, so adding a world means adding one of these, not new drawing code.
 */
export type Palette = readonly [string, string, string, string]

/** The opening scene: violet, pink, cyan and lime. */
export const OPENING_PALETTE: Palette = ['#7117B8', '#FF4EAD', '#37E5E5', '#D7FF68']

/**
 * World 1, "Chaos": hot and aggressive. Blood red, orange, hot magenta and a
 * sharp white-yellow. The first half is the raw colour, the second half is what
 * it cools into once the shards snap together.
 */
export const CHAOS_PALETTE: Palette = ['#FF2D2D', '#FF7A00', '#FF1F8E', '#FFF3B0']

/**
 * World 2, "Infinity": cold and electric. Electric blue, cyan, ice white and a
 * touch of violet, so the tunnel reads as a different world from Chaos.
 */
export const INFINITY_PALETTE: Palette = ['#2B6BFF', '#37E5E5', '#E8F6FF', '#7117B8']

/**
 * World 3, "Duality": one screen, two mirrored halves. The warm half is amber,
 * coral and rose; the cool half is teal, cobalt and ice. Named halves (not a
 * four-slot set) because this world blends one side into the other.
 */
export type DualityPalette = {
  warm: readonly [string, string, string]
  cool: readonly [string, string, string]
  background: string
}

export const DUALITY_PALETTE: DualityPalette = {
  warm: ['#FFB347', '#FF6B6B', '#FF4EAD'],
  cool: ['#1FD1C4', '#2B6BFF', '#E8F6FF'],
  background: '#09070E',
}

/**
 * World 4, "Becoming": the colours of something growing. Deep emerald and lime
 * are the base, gold is the warmth it reaches for and rose is the blossom. The
 * `cold` green-blue is the tint the whole world starts under, before it warms.
 */
export type BecomingPalette = {
  /** The four colours it becomes: emerald, lime, gold and blossom rose. */
  warm: readonly [string, string, string, string]
  /** The cold, green-blue wash everything sits under before it warms up. */
  cold: string
  background: string
}

export const BECOMING_PALETTE: BecomingPalette = {
  warm: ['#0FBF7A', '#B6F24A', '#FFC83D', '#FF7EB6'],
  cold: '#2AA7C9',
  background: '#09070E',
}

/**
 * World 5, "Emergence": creation, possibility and light. The `light` pair is the
 * warm golden-white heart the whole pattern blooms into, and `echoes` is one accent
 * borrowed from each earlier world, in the order they appeared: Chaos magenta,
 * Infinity cyan, Duality coral and Becoming lime.
 */
export type EmergencePalette = {
  /** The warm heart of the light: gold then white-gold. */
  light: readonly [string, string]
  /** One accent from each earlier world, in the order they appeared. */
  echoes: readonly [string, string, string, string]
  background: string
}

export const EMERGENCE_PALETTE: EmergencePalette = {
  light: ['#FFC83D', '#FFF3B0'],
  echoes: ['#FF1F8E', '#37E5E5', '#FF6B6B', '#B6F24A'],
  background: '#09070E',
}

/**
 * The colour universes the Pattern Playground offers. "Cosmic" simply reuses the
 * opening scene's colours, so that world already exists; the other three are three
 * more moods, each a normal `Palette` so the playground can draw any of them.
 */
export const SUNSET_PALETTE: Palette = ['#FF3B2F', '#FF7A00', '#FFC83D', '#FFE8A3']
export const ACID_PALETTE: Palette = ['#B6F24A', '#37E5E5', '#FF1F8E', '#FFF03D']
export const MONO_PALETTE: Palette = ['#4A4A57', '#81818F', '#C2C2CE', '#F4F1FA']

/** The four colour universes the playground can draw in. */
export type Universe = 'cosmic' | 'sunset' | 'acid' | 'mono'

/** Which palette each universe draws in. */
export const PLAYGROUND_PALETTES: Record<Universe, Palette> = {
  cosmic: OPENING_PALETTE,
  sunset: SUNSET_PALETTE,
  acid: ACID_PALETTE,
  mono: MONO_PALETTE,
}

/** Turns "#7117B8" + 0.4 into "rgba(113, 23, 184, 0.4)". */
export function withAlpha(hex: string, alpha: number): string {
  const [red, green, blue] = toChannels(hex)
  return `rgba(${red}, ${green}, ${blue}, ${clamp01(alpha)})`
}

/**
 * A palette on its way to "settled": the first half of the set melts into the
 * second half, so a scene that comes together can start raw and end calm. For
 * Chaos that takes blood red to hot magenta and orange to white-yellow gold.
 */
export function settlePalette(palette: Palette, amount: number): Palette {
  return [
    mixColors(palette[0], palette[2], amount),
    mixColors(palette[1], palette[3], amount),
    palette[2],
    palette[3],
  ]
}

/** Blends two colours: amount 0 keeps `from`, amount 1 gives `to`. */
export function mixColors(from: string, to: string, amount: number): string {
  const t = clamp01(amount)
  const source = toChannels(from)
  const target = toChannels(to)
  const channel = (index: number) =>
    Math.round(source[index] + (target[index] - source[index]) * t)
  return toHex(channel(0), channel(1), channel(2))
}

/**
 * Blends two colours the vivid way. Straight averaging turns colours that sit
 * opposite each other, like amber and teal, into grey mud; this instead walks
 * the hue the short way round the colour wheel, so the midway colour is a bright
 * in-between hue rather than a washed-out one. Used where a scene crosses one
 * colour family over another and has to stay neon the whole way.
 */
export function mixColorsVivid(from: string, to: string, amount: number): string {
  const t = clamp01(amount)
  const a = toHsl(from)
  const b = toHsl(to)

  // Take the shortest way round the hue circle, so 350 -> 10 goes forward.
  let turn = b.h - a.h
  if (turn > 0.5) turn -= 1
  if (turn < -0.5) turn += 1
  const hue = (((a.h + turn * t) % 1) + 1) % 1

  return fromHsl(hue, lerp(a.s, b.s, t), lerp(a.l, b.l, t))
}

/** Hue and lightness written 0..1 and saturation 0..1. */
type Hsl = { h: number; s: number; l: number }

/** "#FFB347" -> { h: 0.1, s: 1, l: 0.64 }. */
function toHsl(hex: string): Hsl {
  const [red, green, blue] = toChannels(hex)
  const r = red / 255
  const g = green / 255
  const b = blue / 255
  const max = Math.max(r, g, b)
  const min = Math.min(r, g, b)
  const l = (max + min) / 2
  const spread = max - min
  if (spread === 0) return { h: 0, s: 0, l }

  const s = spread / (1 - Math.abs(2 * l - 1))
  let h: number
  if (max === r) h = ((g - b) / spread) % 6
  else if (max === g) h = (b - r) / spread + 2
  else h = (r - g) / spread + 4
  h /= 6
  return { h: h < 0 ? h + 1 : h, s, l }
}

/** The inverse of `toHsl`, back to a "#rrggbb" string. */
function fromHsl(h: number, s: number, l: number): string {
  const chroma = (1 - Math.abs(2 * l - 1)) * s
  const second = chroma * (1 - Math.abs(((h * 6) % 2) - 1))
  const base = l - chroma / 2

  const sector = Math.floor(h * 6) % 6
  const rgb: [number, number, number] =
    sector === 0
      ? [chroma, second, 0]
      : sector === 1
        ? [second, chroma, 0]
        : sector === 2
          ? [0, chroma, second]
          : sector === 3
            ? [0, second, chroma]
            : sector === 4
              ? [second, 0, chroma]
              : [chroma, 0, second]

  return toHex(
    Math.round((rgb[0] + base) * 255),
    Math.round((rgb[1] + base) * 255),
    Math.round((rgb[2] + base) * 255),
  )
}

/** "#7117B8" -> [113, 23, 184]. */
function toChannels(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  return [
    parseInt(value.slice(0, 2), 16),
    parseInt(value.slice(2, 4), 16),
    parseInt(value.slice(4, 6), 16),
  ]
}

/** [113, 23, 184] -> "#7117B8". */
function toHex(red: number, green: number, blue: number): string {
  const pair = (channel: number) => channel.toString(16).padStart(2, '0')
  return `#${pair(red)}${pair(green)}${pair(blue)}`
}
