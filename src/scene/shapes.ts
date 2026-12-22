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

/** A closed regular polygon centred on the origin: a hexagon when sides is 6. */
export function tracePolygon(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  rotation = 0,
): void {
  ctx.beginPath()
  for (let corner = 0; corner < sides; corner += 1) {
    const angle = rotation + (corner / sides) * Math.PI * 2
    const x = Math.cos(angle) * radius
    const y = Math.sin(angle) * radius
    if (corner === 0) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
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
