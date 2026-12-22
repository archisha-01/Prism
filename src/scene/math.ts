/** Keeps a number inside 0..1. */
export const clamp01 = (value: number) => (value < 0 ? 0 : value > 1 ? 1 : value)

/** Blends between two numbers: t = 0 gives a, t = 1 gives b. */
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Slow, even fade from 0 to 1 between two edges of the scroll. */
export function smoothstep(edge0: number, edge1: number, value: number): number {
  const t = clamp01((value - edge0) / (edge1 - edge0))
  return t * t * (3 - 2 * t)
}

/** Eases a 0..1 value so the bloom starts gently and settles gently. */
export function easeInOutCubic(t: number): number {
  const x = clamp01(t)
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2
}

/** Eases a 0..1 value so it starts fast and slows to a stop: quick, then calm. */
export function easeOutCubic(t: number): number {
  const x = clamp01(t)
  return 1 - Math.pow(1 - x, 3)
}

/** Overshoots past 1, then settles back: gives moving shapes a snappy "click". */
export function easeOutBack(t: number): number {
  const x = clamp01(t)
  const back = 1.70158
  const pull = back + 1
  return 1 + pull * Math.pow(x - 1, 3) + back * Math.pow(x - 1, 2)
}

/** Degrees to radians. */
export const rad = (degrees: number) => (degrees * Math.PI) / 180

/** How many of `total` pieces to draw at a given detail: 1 = all, 0.6 = a bit over half. */
export function detailCount(total: number, detail: number): number {
  return Math.max(1, Math.min(total, Math.round(total * detail)))
}

/**
 * True when index `i` of `total` is one of `keep` picks spread evenly across them.
 * A phone uses this to draw a share of a scene's pieces: the picks are spread over
 * the whole pattern, so the scene still looks complete, just lighter.
 */
export function keepsPiece(i: number, total: number, keep: number): boolean {
  return Math.floor(((i + 1) * keep) / total) !== Math.floor((i * keep) / total)
}
