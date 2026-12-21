import { withAlpha } from './palette'

/** A point on a shape, in whatever space the caller is drawing in. */
export type Point = readonly [number, number]

/** A closed path through the points with sharp corners: used for broken glass. */
export function traceSharp(ctx: CanvasRenderingContext2D, points: Point[]): void {
  ctx.beginPath()
  points.forEach(([x, y], index) => {
    if (index === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  })
  ctx.closePath()
}

/**
 * Two additive passes over the path you just traced: a wide faint halo first,
 * then a thin bright line. This is what makes an edge look lit up.
 */
export function strokeNeon(
  ctx: CanvasRenderingContext2D,
  color: string,
  alpha: number,
  lineWidth: number,
  glowWidth = 0,
): void {
  if (glowWidth > 0) {
    ctx.lineWidth = glowWidth
    ctx.strokeStyle = withAlpha(color, 0.14 * alpha)
    ctx.stroke()
  }

  ctx.lineWidth = lineWidth
  ctx.strokeStyle = withAlpha(color, 0.9 * alpha)
  ctx.stroke()
}
