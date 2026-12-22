import { traceBloom } from '../scene/becoming'
import { drawGlow } from '../scene/glow'
import { detailCount, keepsPiece } from '../scene/math'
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

/** How much the slow breath swells the design, either side of its rest size. */
const BREATH = 0.02

/**
 * The main design is kept a whisker inside the strip it is framed in, so the breath
 * can never push a shape out of view behind the control panel. Its diameter is
 * therefore just about the full height of that strip.
 */
const MAIN_FIT = 0.98

/** How faintly the outer layer is drawn, so it fills the sides without competing. */
const OUTER_ALPHA = 0.32

/**
 * The strip of the canvas the main design is framed in, and where its middle sits.
 * On screen that is the space above the control panel; for a saved image it is the
 * whole square.
 */
export type PatternView = {
  /** How tall the strip is, in canvas pixels. The design's diameter fills this. */
  visibleHeight: number
  /** The middle of the strip, measured down the canvas, in canvas pixels. */
  centerY: number
}

/** Everything the drawer needs beyond the pattern and its palette. */
export type PatternDrawOptions = {
  /** Paints a solid colour behind everything, so a saved image is never see-through. */
  background?: string
  /** Where the main design is framed. Defaults to the whole canvas. */
  view?: PatternView
  /**
   * The share of the pattern's shapes to draw: 1 draws them all. A phone passes
   * less, so fewer shapes are painted each frame; 1 is the default, which keeps a
   * saved image at full quality.
   */
  detail?: number
}

/**
 * Paints one frame of the playground pattern. Pure draw code: no React, no state,
 * and no smoothing of its own. `palette` supplies every colour and `time` is the
 * seconds it has been animating, so the same inputs always give the same frame.
 *
 * The pattern is one half-wedge repeated and mirrored `segments` times, which is
 * exactly what a kaleidoscope is. Fills are drawn flat and saturated; only the
 * edges and the halo are added on top, so colours stay vivid without turning white.
 *
 * The main design is centred on the middle of the visible strip and sized so its
 * diameter is the strip's height: every main shape can be seen, and none hides
 * behind the panel. The same pattern is then drawn again, fainter and larger, all
 * the way to the corners, so the space to the left and right is never empty.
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
  options: PatternDrawOptions = {},
): void {
  const { background, view, detail = 1 } = options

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

  const room: PatternView = view ?? { visibleHeight: height, centerY: height / 2 }
  const visible = Math.max(1, room.visibleHeight)
  const centerY = room.centerY

  // How far the pattern's own outline reaches, as a share of the design's radius.
  const extent = patternExtent(pattern)
  const half = Math.PI / pattern.segments
  const spin = pattern.rotation + time * SPIN_RATE
  const breath = 1 + BREATH * Math.sin((time / BREATH_PERIOD) * Math.PI * 2)

  // On a phone fewer shapes are painted per frame. They are spread evenly across
  // the pattern, so it still reads as the same design, just a little lighter.
  const keep = detailCount(pattern.shapes.length, detail)

  // The main design: its diameter is the height of the strip.
  const mainRadius = (visible / 2) * MAIN_FIT * breath
  const mainLength = mainRadius / extent

  // Far enough for the outer layer's tips to reach the furthest corner.
  const cover = Math.hypot(width / 2, Math.max(centerY, height - centerY)) + 2

  ctx.save()
  ctx.translate(width / 2, centerY)

  paintHalo(ctx, cover, palette)

  // Only worth drawing when the design really does leave room at its sides; on a
  // tall, narrow screen it already reaches both edges, so the extra pass is skipped.
  ctx.globalCompositeOperation = 'source-over'
  if (mainRadius < width / 2) {
    paintWedges(ctx, pattern, palette, time, cover / extent, extent, half, spin, OUTER_ALPHA, keep)
  }
  // The main design last, cleanly on top of the faint outer copy.
  paintWedges(ctx, pattern, palette, time, mainLength, extent, half, spin, 1, keep)

  ctx.globalCompositeOperation = 'source-over'
  ctx.restore()
}

/**
 * How far the furthest shape's outline reaches from the centre, as a share of the
 * design's radius. The bloom swells its corners and leans them to one side, so the
 * true tip sits a little past the shape's own size.
 */
function patternExtent(pattern: Pattern): number {
  let extent = 0
  for (const shape of pattern.shapes) {
    const tip = shape.distance + shape.size * (1 + shape.bulge + Math.abs(shape.lean))
    if (tip > extent) extent = tip
  }
  return Math.max(0.2, extent)
}

/** Soft coloured halo behind everything, so the shapes bloom out of a light. */
function paintHalo(ctx: CanvasRenderingContext2D, reach: number, palette: Palette): void {
  // The colours never change for a given palette, so the glow is drawn from a
  // cached picture instead of building a fresh radial gradient every frame.
  drawGlow(
    ctx,
    reach * 1.1,
    [
      [0, withAlpha(palette[0], 0.42)],
      [0.4, withAlpha(palette[1], 0.22)],
      [0.75, withAlpha(palette[2], 0.1)],
      [1, withAlpha(palette[2], 0)],
    ],
    1,
  )
}

/**
 * Draws the whole kaleidoscope once at a given size: every wedge, each flipped on
 * its own seam. `alpha` scales the whole pass, which is how the outer layer is kept
 * faint without a second set of drawing rules. `keep` is how many of the pattern's
 * shapes each wedge paints.
 */
function paintWedges(
  ctx: CanvasRenderingContext2D,
  pattern: Pattern,
  palette: Palette,
  time: number,
  length: number,
  extent: number,
  half: number,
  spin: number,
  alpha: number,
  keep: number,
): void {
  // Big enough to hold the design's own tips, plus a little for their lit edges.
  const clipRadius = length * extent * 1.06

  for (let wedge = 0; wedge < pattern.segments; wedge += 1) {
    const angle = spin + (wedge / pattern.segments) * Math.PI * 2
    for (const mirror of [1, -1]) {
      ctx.save()
      ctx.rotate(angle)
      ctx.scale(1, mirror)
      paintHalfWedge(ctx, length, clipRadius, half, wedge, pattern, palette, time, alpha, keep)
      ctx.restore()
    }
  }
}

/**
 * One half of one wedge: every shape of the pattern, placed between the wedge's
 * centre line and its outer edge. The mirrored copy in `paintWedges` is what
 * completes the wedge.
 */
function paintHalfWedge(
  ctx: CanvasRenderingContext2D,
  length: number,
  clipRadius: number,
  half: number,
  wedge: number,
  pattern: Pattern,
  palette: Palette,
  time: number,
  alpha: number,
  keep: number,
): void {
  ctx.save()
  // Keep every shape inside its own wedge. Clipping at the wedge's seams is what
  // makes the mirroring read as a clean kaleidoscope instead of a tangle.
  ctx.beginPath()
  ctx.moveTo(0, 0)
  ctx.arc(0, 0, clipRadius, 0, half)
  ctx.closePath()
  ctx.clip()

  const total = pattern.shapes.length
  for (let index = 0; index < total; index += 1) {
    // On a phone only a spread-out share of the shapes is drawn.
    if (!keepsPiece(index, total, keep)) continue
    const shape = pattern.shapes[index]
    const inside = shape.spread * half
    const radius = shape.size * length
    // Rotating the palette by the wedge index sends the colours around the ring.
    const colour = palette[(shape.colour + wedge) % palette.length]

    ctx.save()
    ctx.translate(Math.cos(inside) * shape.distance * length, Math.sin(inside) * shape.distance * length)
    ctx.rotate(shape.turn + Math.sin(time * 0.6 + shape.ring) * DRIFT)
    traceBloom(ctx, radius, shape.sides, shape.roundness, shape.bulge, shape.lean)

    // Flat, saturated fill first...
    ctx.fillStyle = withAlpha(colour, FILL_ALPHA * alpha)
    ctx.fill()

    // ...then the lit edge, added on top so it glows without washing the fill out.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(
      ctx,
      colour,
      EDGE_ALPHA * alpha,
      Math.max(1, Math.min(2, radius * 0.08)),
      Math.max(3, radius * 0.4),
    )
    ctx.restore()

    ctx.restore()
  }

  ctx.restore()
}
