import { clamp01, easeInOutCubic, lerp, rad, smoothstep } from './math'
import { PRISM_COLORS, withAlpha } from './palette'

/** How many mirrored wedges the finished bloom is built from. */
export const SEGMENTS = 8

/** The quiet closed shape you see before scrolling: a small rosette. */
const CORE_PETALS = 6

/** Each wedge fades in over this slice of the scroll. */
const WEDGE_FADE = 0.16

/** The last of the 8 wedges finishes fading in at this point of the scroll. */
const WEDGE_SPREAD = 0.72

export type KaleidoscopeFrame = {
  /** Canvas size in CSS pixels. */
  width: number
  height: number
  /** How far the page is scrolled, 0 = closed shape, 1 = full bloom. */
  progress: number
  /** Seconds since the scene started, used for the idle spin and pulsing. */
  time: number
  /** Sine wave in -1..1 that drives the slow pulse. Stays 0 for reduced motion. */
  pulse: number
}

/** A point written as [distance, angle]. */
type Polar = readonly [number, number]

// The half-wedge shapes. Distance is a fraction of the wedge length,
// angle is a fraction of the half-wedge width (0 = the wedge's centre line).
const INNER_SHARD: Polar[] = [[0.07, 0.18], [0.21, 0.86], [0.35, 0.54], [0.29, 0.08]]
const MID_SHARD: Polar[] = [[0.27, 0.1], [0.47, 0.96], [0.64, 0.6], [0.5, 0.1]]
const OUTER_SHARD: Polar[] = [[0.56, 0.26], [0.84, 0.99], [1, 0.38], [0.68, 0.05]]
const SPINE: Polar[] = [[0.14, 0.03], [0.44, 0.12], [0.76, 0.03], [0.44, 0]]

/** Paints one frame of the opening scene. Pure draw code, no React and no state. */
export function drawKaleidoscope(
  ctx: CanvasRenderingContext2D,
  frame: KaleidoscopeFrame,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  // Half of the screen's diagonal: "full screen" no matter the aspect ratio.
  const reach = Math.hypot(width, height) / 2
  const grow = easeInOutCubic(progress)
  const breath = 1 + 0.045 * pulse
  const halfWedge = Math.PI / SEGMENTS
  const spin = progress * rad(60) + time * 0.06
  const wedgeLength = reach * lerp(0.05, 1.02, grow) * breath

  ctx.save()
  ctx.translate(width / 2, height / 2)

  paintGlow(ctx, reach, grow, pulse)

  // The shards are painted normally (not additively) so their colours stay
  // saturated. Only the glows and edges are added on top, which is what keeps
  // the bright overlaps from washing out to white.
  ctx.globalCompositeOperation = 'source-over'

  for (let wedge = 0; wedge < SEGMENTS; wedge += 1) {
    const born = (wedge / SEGMENTS) * WEDGE_SPREAD
    const alpha = smoothstep(born, born + WEDGE_FADE, progress)
    if (alpha <= 0.002) continue

    const angle = spin + (wedge / SEGMENTS) * Math.PI * 2
    for (const mirror of [1, -1]) {
      ctx.save()
      ctx.rotate(angle)
      ctx.scale(1, mirror)
      paintHalfWedge(ctx, wedgeLength, halfWedge, alpha, wedge, pulse)
      ctx.restore()
    }
  }

  ctx.globalCompositeOperation = 'source-over'
  paintCore(ctx, reach * lerp(0.045, 0.11, grow) * breath, 1 - 0.45 * grow, spin, pulse)
  ctx.restore()
}

/** Soft coloured halo behind everything, so the shapes have something to bloom out of. */
function paintGlow(
  ctx: CanvasRenderingContext2D,
  reach: number,
  grow: number,
  pulse: number,
): void {
  const strength = 0.35 + 0.65 * grow + 0.08 * pulse
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * lerp(0.4, 1.1, grow))
  // Purple into pink into cyan: bright but never a white core.
  gradient.addColorStop(0, withAlpha(PRISM_COLORS[0], 0.5 * strength))
  gradient.addColorStop(0.35, withAlpha(PRISM_COLORS[1], 0.3 * strength))
  gradient.addColorStop(0.7, withAlpha(PRISM_COLORS[2], 0.12 * strength))
  gradient.addColorStop(1, withAlpha(PRISM_COLORS[2], 0))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = gradient
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.restore()
}

/**
 * One half of one wedge: the shapes below sit between the wedge's centre line
 * and its edge, and the mirrored copy in drawKaleidoscope completes the wedge.
 */
function paintHalfWedge(
  ctx: CanvasRenderingContext2D,
  length: number,
  halfWedge: number,
  alpha: number,
  wedge: number,
  pulse: number,
): void {
  const size = length * (1 + 0.06 * pulse)

  ctx.save()
  traceWedge(ctx, length * 1.14, halfWedge)
  ctx.clip()

  const offset = wedge % PRISM_COLORS.length
  const colour = (step: number) => PRISM_COLORS[(offset + step) % PRISM_COLORS.length]

  // A faint tinted pane, so every wedge reads as its own sheet of glass.
  traceWedge(ctx, size * 1.02, halfWedge)
  ctx.fillStyle = withAlpha(colour(0), 0.12 * alpha)
  ctx.fill()

  // Solid shards, biggest first so the smaller ones stay on top of them.
  paintShape(ctx, OUTER_SHARD, size, halfWedge, colour(0), 0.5 * alpha)
  paintShape(ctx, MID_SHARD, size, halfWedge, colour(2), 0.62 * alpha)
  paintShape(ctx, INNER_SHARD, size, halfWedge, colour(3), 0.72 * alpha)
  paintShape(ctx, SPINE, size, halfWedge, colour(1), 0.55 * alpha)

  // Lit-up edges last, added on top of the flat colours.
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  paintEdge(ctx, OUTER_SHARD, size, halfWedge, colour(0), alpha, true)
  paintEdge(ctx, MID_SHARD, size, halfWedge, colour(2), 0.85 * alpha, false)
  paintEdge(ctx, INNER_SHARD, size, halfWedge, colour(3), 0.7 * alpha, false)

  // Bright rim of the wedge and one sparkle in the middle of it.
  ctx.beginPath()
  ctx.arc(0, 0, size * 0.99, 0, halfWedge)
  ctx.lineWidth = Math.max(1, Math.min(2, size * 0.003))
  ctx.strokeStyle = withAlpha(colour(1), 0.85 * alpha)
  ctx.stroke()

  const sparkleAngle = halfWedge * 0.45
  ctx.beginPath()
  ctx.arc(
    size * 0.5 * Math.cos(sparkleAngle),
    size * 0.5 * Math.sin(sparkleAngle),
    Math.max(1.5, size * 0.022),
    0,
    Math.PI * 2,
  )
  ctx.fillStyle = withAlpha(colour(3), 0.9 * alpha)
  ctx.fill()
  ctx.restore()

  ctx.restore()
}

/** Fills one polar shape of a half-wedge with a flat, fully saturated colour. */
function paintShape(
  ctx: CanvasRenderingContext2D,
  shape: Polar[],
  length: number,
  halfWedge: number,
  color: string,
  alpha: number,
): void {
  tracePath(ctx, shape, length, halfWedge)
  ctx.fillStyle = withAlpha(color, alpha)
  ctx.fill()
}

/** A thin bright line along a shape's edge, with an optional soft glow pass. */
function paintEdge(
  ctx: CanvasRenderingContext2D,
  shape: Polar[],
  length: number,
  halfWedge: number,
  color: string,
  alpha: number,
  glow: boolean,
): void {
  tracePath(ctx, shape, length, halfWedge)

  if (glow) {
    ctx.lineWidth = Math.max(4, length * 0.022)
    ctx.strokeStyle = withAlpha(color, 0.14 * alpha)
    ctx.stroke()
  }

  ctx.lineWidth = Math.max(1, Math.min(2, length * 0.0035))
  ctx.strokeStyle = withAlpha(color, 0.9 * alpha)
  ctx.stroke()
}

/** The closed shape of a wedge, used for the clip and the tinted pane. */
function traceWedge(
  ctx: CanvasRenderingContext2D,
  radius: number,
  halfWedge: number,
): void {
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, radius, 0, halfWedge)
  ctx.closePath()
}

/** Turns polar points into a closed path with softly rounded corners. */
function tracePath(
  ctx: CanvasRenderingContext2D,
  shape: Polar[],
  length: number,
  halfWedge: number,
): void {
  const points = shape.map(([distance, angle]) => [
    distance * length * Math.cos(angle * halfWedge),
    distance * length * Math.sin(angle * halfWedge),
  ])
  const last = points[points.length - 1]

  ctx.beginPath()
  ctx.moveTo((last[0] + points[0][0]) / 2, (last[1] + points[0][1]) / 2)
  for (let i = 0; i < points.length; i += 1) {
    const current = points[i]
    const next = points[(i + 1) % points.length]
    ctx.quadraticCurveTo(current[0], current[1], (current[0] + next[0]) / 2, (current[1] + next[1]) / 2)
  }
  ctx.closePath()
}

/** The small symmetrical rosette in the middle. It is what pulses while you rest. */
function paintCore(
  ctx: CanvasRenderingContext2D,
  radius: number,
  alpha: number,
  spin: number,
  pulse: number,
): void {
  const swell = 1 + 0.07 * pulse
  const tip = radius * swell

  for (let petal = 0; petal < CORE_PETALS; petal += 1) {
    const angle = spin * 0.6 + (petal / CORE_PETALS) * Math.PI * 2
    const color = PRISM_COLORS[petal % PRISM_COLORS.length]

    ctx.save()
    ctx.rotate(angle)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.quadraticCurveTo(radius * 0.55, radius * 0.42, tip, 0)
    ctx.quadraticCurveTo(radius * 0.55, -radius * 0.42, 0, 0)
    ctx.closePath()

    ctx.fillStyle = withAlpha(color, 0.88 * alpha)
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    ctx.lineWidth = Math.max(1, Math.min(2, radius * 0.03))
    ctx.strokeStyle = withAlpha(color, 0.85 * alpha)
    ctx.stroke()
    ctx.restore()
  }

  // Bright heart, plus a thin ring of light around it.
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.3 * swell, 0, Math.PI * 2)
  ctx.fillStyle = withAlpha(PRISM_COLORS[3], 0.9 * alpha)
  ctx.fill()

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.beginPath()
  ctx.arc(0, 0, radius * 0.46 * swell, 0, Math.PI * 2)
  ctx.lineWidth = Math.max(1, Math.min(2, radius * 0.03))
  ctx.strokeStyle = withAlpha(PRISM_COLORS[2], 0.7 * alpha)
  ctx.stroke()
  ctx.restore()
}
