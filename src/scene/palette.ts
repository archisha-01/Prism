import { clamp01 } from './math'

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
