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

/** Degrees to radians. */
export const rad = (degrees: number) => (degrees * Math.PI) / 180
