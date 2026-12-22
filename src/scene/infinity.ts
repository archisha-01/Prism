import type { SceneFrame } from './frame'
import { drawGlow } from './glow'
import { clamp01, detailCount, easeInOutCubic, keepsPiece, lerp, smoothstep } from './math'
import { withAlpha, type Palette } from './palette'
import { strokeNeon, tracePolygon } from './shapes'

/** The one shape this world is made of: a hexagon. */
const SIDES = 6

/** A hexagon standing on a point, so it reads the same from every angle. */
const HEX_TURN = -Math.PI / 2

/** How much bigger each step down the tunnel is: this is the perspective. */
const RING_GROWTH = 1.42

/** Size of the ring one step in front of the camera, as a share of the reach. */
const RING_BASE = 0.045

/** How many rings the tunnel is built from, and the most ever drawn at once. */
const RING_TOTAL = 20
const RING_LIMIT = 14

/** How many ring-steps the camera travels forward, and where it stops. */
const TRAVEL = 7
const TRAVEL_END = 0.55

/** How deep the tunnel is revealed at rest, and how much deeper by the end. */
const REVEAL_AT_START = 0.6
const REVEAL_MAX = 10

/** When the zoom-out runs, and how small the whole tunnel ends up. */
const ZOOM_START = 0.5
const ZOOM_END = 0.95
const ZOOM_AMOUNT = 0.5

/** When the line under the tunnel fades in, while the zoom-out begins. */
const MESSAGE_FADE_IN = 0.5
const MESSAGE_FADE_DONE = 0.7

/**
 * Which palette slot each ring uses, cycling so violet stays a rare accent and
 * the ice white only turns up now and then.
 */
const RING_TINTS = [0, 1, 2, 1, 0, 3, 1, 2]

/**
 * Paints one frame of the Infinity scene. Pure draw code, no React and no state.
 * `palette` supplies every colour, so another world can reuse this drawing.
 */
export function drawInfinity(
  ctx: CanvasRenderingContext2D,
  frame: SceneFrame,
  palette: Palette,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const reach = Math.hypot(width, height) / 2
  // The camera moves forward through the tunnel, then stops for the zoom-out.
  const camera = easeInOutCubic(clamp01(progress / TRAVEL_END)) * TRAVEL
  const reveal = REVEAL_AT_START + smoothstep(0.03, 0.45, progress) * REVEAL_MAX
  const zoomed = smoothstep(ZOOM_START, ZOOM_END, progress)
  const scene = lerp(1, ZOOM_AMOUNT, zoomed)
  const spin = time * 0.05

  ctx.save()
  ctx.translate(width / 2, height / 2)
  // Zooming out shrinks the whole tunnel, which reveals it as one object.
  ctx.scale(scene, scene)

  paintGlow(ctx, reach, clamp01(progress / 0.45), pulse, palette)

  // Far rings are the small ones, so painting them first keeps the near ones
  // on top. The hard cap keeps the shape count fixed no matter the screen.
  const firstRing = Math.max(0, Math.ceil(camera))
  const lastRing = Math.min(RING_TOTAL, firstRing + RING_LIMIT)
  // On a phone only a spread-out share of the tunnel's rings is drawn per frame.
  const keep = detailCount(RING_LIMIT, frame.detail)

  for (let index = firstRing; index < lastRing; index += 1) {
    if (!keepsPiece(index - firstRing, lastRing - firstRing, keep)) continue
    const depth = index - camera
    const alpha = ringAlpha(depth, reveal)
    if (alpha <= 0.004) continue
    paintRing(ctx, reach, depth, alpha, index, spin, palette)
  }

  paintCore(ctx, reach, zoomed, spin, pulse, palette)
  ctx.restore()
}

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  return smoothstep(MESSAGE_FADE_IN, MESSAGE_FADE_DONE, progress)
}

/**
 * How visible one ring is. A ring fades in as the camera reaches it, then fades
 * out again at the tunnel's far edge, so rings never appear or vanish abruptly.
 */
function ringAlpha(depth: number, reveal: number): number {
  const arriving = smoothstep(0, 0.8, depth)
  const farEdge = 1 - smoothstep(reveal - 1.5, reveal, depth)
  return arriving * farEdge
}

/** One hexagonal frame of the tunnel, at a given depth from the camera. */
function paintRing(
  ctx: CanvasRenderingContext2D,
  reach: number,
  depth: number,
  alpha: number,
  index: number,
  spin: number,
  palette: Palette,
): void {
  const radius = reach * RING_BASE * Math.pow(RING_GROWTH, depth)
  const colour = palette[RING_TINTS[index % RING_TINTS.length]]

  ctx.save()
  // Each ring is turned a little more than the last, which makes a spiral.
  ctx.rotate(HEX_TURN + index * 0.18 + depth * 0.05 + spin * 0.4)

  tracePolygon(ctx, radius, SIDES)
  ctx.fillStyle = withAlpha(colour, 0.09 * alpha)
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  strokeNeon(
    ctx,
    colour,
    0.85 * alpha,
    Math.min(3, Math.max(1, radius * 0.012)),
    Math.min(12, Math.max(4, radius * 0.03)),
  )
  ctx.restore()
}

/** Soft cold light filling the tunnel, strongest near the vanishing point. */
function paintGlow(
  ctx: CanvasRenderingContext2D,
  reach: number,
  grow: number,
  pulse: number,
  palette: Palette,
): void {
  const strength = 0.3 + 0.6 * grow + 0.06 * pulse
  // Cyan at the heart into electric blue into a violet edge. The colours are fixed
  // for a palette, so the glow is drawn from a cached picture, not a new gradient.
  drawGlow(
    ctx,
    reach * lerp(0.25, 1, grow),
    [
      [0, withAlpha(palette[1], 0.45)],
      [0.35, withAlpha(palette[0], 0.26)],
      [0.7, withAlpha(palette[3], 0.1)],
      [1, withAlpha(palette[3], 0)],
    ],
    strength,
  )
}

/**
 * The small shape at the very centre that the whole tunnel is made of: two
 * mirrored triangles, plus a bright heart where the vanishing point sits.
 */
function paintCore(
  ctx: CanvasRenderingContext2D,
  reach: number,
  zoomed: number,
  spin: number,
  pulse: number,
  palette: Palette,
): void {
  const radius = reach * lerp(0.05, 0.085, zoomed) * (1 + 0.06 * pulse)
  const turn = spin * 0.6

  ctx.globalCompositeOperation = 'source-over'
  for (const mirror of [0, Math.PI / 3]) {
    ctx.save()
    ctx.rotate(turn + mirror)
    tracePolygon(ctx, radius, 3, HEX_TURN)
    ctx.fillStyle = withAlpha(palette[0], 0.5)
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(ctx, palette[1], 0.9, Math.max(1, radius * 0.05), radius * 0.1)
    ctx.restore()
  }

  // Bright heart, so the tunnel always has a light at the end of it.
  tracePolygon(ctx, radius * 0.34, SIDES, HEX_TURN)
  ctx.fillStyle = withAlpha(palette[2], 0.92)
  ctx.fill()

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  tracePolygon(ctx, radius * 0.72, SIDES, HEX_TURN)
  ctx.lineWidth = Math.max(1, radius * 0.045)
  ctx.strokeStyle = withAlpha(palette[3], 0.75)
  ctx.stroke()
  ctx.restore()
}
