import { traceBloom } from '../scene/becoming'
import { withAlpha, type Palette } from '../scene/palette'
import { strokeNeon } from '../scene/shapes'
import type { Pattern } from './pattern'

/** How fast the whole pattern turns, in radians per second. Slow on purpose. */
const SPIN_RATE = 0.05

/** Seconds for one full breath of the pattern in and out. */
const BREATH_PERIOD = 6

/** How far each ring drifts on its own, so the motion never looks mechanical. */
const DRIFT = 0.05

/** Fills stay see-through so overlapping shapes build colour instead of covering it. */
const FILL_ALPHA = 0.34

/** The thin lit edge drawn on top of every shape. */
const EDGE_ALPHA = 0.78

/**
 * Paints one frame of the playground pattern. Pure draw code: no React, no state,
 * and no smoothing of its own. `palette` supplies every colour and `time` is the
 * seconds it has been animating, so the same inputs always give the same frame.
 *
 * The pattern is one half-wedge repeated and mirrored `segments` times, which is
 * exactly what a kaleidoscope is. Fills are drawn flat and saturated; only the
 * edges and the halo are added on top, so colours stay vivid without turning white.
 *
 * On screen it leaves the background see-through, so the page's own dark colour
 * shows. A saved image has nothing behind it, so `background` paints a solid
 * underlay first when one is given.
 */
export function drawPattern(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  pattern: Pattern,
  palette: Palette,
  time: number,
  background?: string,
): void {
  if (background) {
    ctx.save()
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
    ctx.restore()
  } else {
    ctx.clearRect(0, 0, width, height)
  }
  if (width <= 0 || height <= 0 || pattern.shapes.length === 0) return

  // Half of the screen's diagonal: "full screen" whatever the aspect ratio.
  const reach = Math.hypot(width, height) / 2
  const half = Math.PI / pattern.segments
  const spin = pattern.rotation + time * SPIN_RATE
  const breath = 1 + 0.025 * Math.sin((time / BREATH_PERIOD) * Math.PI * 2)
  const length = reach * breath

  ctx.save()
  ctx.translate(width / 2, height / 2)

  paintHalo(ctx, reach, palette)

  ctx.globalCompositeOperation = 'source-over'
  for (let wedge = 0; wedge < pattern.segments; wedge += 1) {
    const angle = spin + (wedge / pattern.segments) * Math.PI * 2
    for (const mirror of [1, -1]) {
      ctx.save()
      ctx.rotate(angle)
      ctx.scale(1, mirror)
      paintHalfWedge(ctx, length, half, wedge, pattern, palette, time)
      ctx.restore()
    }
  }

  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
}

/** Soft coloured halo behind everything, so the shapes bloom out of a light. */
function paintHalo(ctx: CanvasRenderingContext2D, reach: number, palette: Palette): void {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * 1.1)
  gradient.addColorStop(0, withAlpha(palette[0], 0.42))
  gradient.addColorStop(0.4, withAlpha(palette[1], 0.22))
  gradient.addColorStop(0.75, withAlpha(palette[2], 0.1))
  gradient.addColorStop(1, withAlpha(palette[2], 0))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = gradient
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.restore()
}

/**
 * One half of one wedge: every shape of the pattern, placed between the wedge's
 * centre line and its outer edge. The mirrored copy in `drawPattern` is what
 * completes the wedge.
 */
function paintHalfWedge(
  ctx: CanvasRenderingContext2D,
  length: number,
  half: number,
  wedge: number,
  pattern: Pattern,
  palette: Palette,
  time: number,
): void {
  ctx.save()
  // Keep every shape inside its own wedge. Clipping at the wedge's seams is what
  // makes the mirroring read as a clean kaleidoscope instead of a tangle.
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, length * 1.2, 0, half)
  ctx.closePath()
  ctx.clip()

  for (const shape of pattern.shapes) {
    const inside = shape.spread * half
    const radius = shape.size * length
    // Rotating the palette by the wedge index sends the colours around the ring.
    const colour = palette[(shape.colour + wedge) % palette.length]

    ctx.save()
    ctx.translate(Math.cos(inside) * shape.distance * length, Math.sin(inside) * shape.distance * length)
    ctx.rotate(shape.turn + Math.sin(time * 0.6 + shape.ring) * DRIFT)
    traceBloom(ctx, radius, shape.sides, shape.roundness, shape.bulge, shape.lean)

    // Flat, saturated fill first...
    ctx.fillStyle = withAlpha(colour, FILL_ALPHA)
    ctx.fill()

    // ...then the lit edge, added on top so it glows without washing the fill out.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(
      ctx,
      colour,
      EDGE_ALPHA,
      Math.max(1, Math.min(2, radius * 0.08)),
      Math.max(3, radius * 0.4),
    )
    ctx.restore()

    ctx.restore()
  }

  ctx.restore()
}
