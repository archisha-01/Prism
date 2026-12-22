import type { SceneFrame } from './frame'
import { drawGlow } from './glow'
import { clamp01, detailCount, easeInOutCubic, keepsPiece, lerp, smoothstep } from './math'
import { mixColorsVivid, withAlpha, type BecomingPalette } from './palette'
import { strokeNeon, tracePolygon } from './shapes'

/** Ten wedges around the centre; each is mirrored, giving one full kaleidoscope. */
const WEDGES = 10

/** The angle of one full wedge. */
const WEDGE_ANGLE = (Math.PI * 2) / WEDGES

/**
 * The three rings of shapes, from the middle outwards. `out` is how far the ring
 * sits from the centre and `size` is the shape's own radius, both as shares of the
 * screen's reach. `sides` fixes the geometric shape: 3 a triangle, 4 a diamond and
 * 6 a hexagon. `slot` picks which warm colour the ring becomes, and `outline` marks
 * the ring that starts as a hollow hexagon outline and only fills in as it grows.
 */
const RINGS = [
  { out: 0.3, size: 0.16, sides: 3, slot: 0, outline: false },
  { out: 0.62, size: 0.24, sides: 4, slot: 1, outline: false },
  { out: 0.98, size: 0.35, sides: 6, slot: 2, outline: true },
]

/** How big the whole pattern is at the very start, and once it fills the screen. */
const SCALE_START = 0.2
const SCALE_END = 1

/** How much further out each shape drifts as it blooms, so the growth spreads. */
const BLOOM_SPREAD = 0.26

/** The point of the scroll where the whole pattern has grown to full screen. */
const GROW_END = 0.74

/** How much later each ring starts than the one inside it, so the rings swell out
 *  of step and the growth feels alive rather than mechanical. */
const RING_STAGGER = 0.07

/** Where the straight edges begin to bend, and where the shapes are fully organic. */
const MORPH_START = 0.12
const MORPH_END = 0.86

/** How far the corners swell into petals, leaves and wings at the organic end. */
const PETAL_BULGE = 0.42

/** How far a shape leans sideways at the organic end: the butterfly-wing curl. */
const WING_LEAN = 0.18

/** Where the colours warm from the cold green-blue up towards gold and rose. */
const WARM_START = 0.14
const WARM_END = 0.9

/** How fast the whole pattern drifts, and how far it sweeps across the scroll. */
const TURN_RATE = 0.035
const TURN_SWEEP = 0.5

/** Where the geometric skeleton starts to pulse, right at the end of the scroll. */
const PULSE_START = 0.86

/** When the closing line fades in, just after the shapes begin to curve. */
const MESSAGE_FADE_IN = 0.2
const MESSAGE_FADE_DONE = 0.56

/**
 * Paints one frame of the Becoming scene. Pure draw code, no React and no state.
 *
 * Ten wedges ring the centre, each a tight grid of a triangle, a diamond and a
 * hexagon outline. Scrolling grows the pattern out to fill the screen and bends it
 * into an organic bloom: the straight edges curve, the corners swell into petals,
 * leaves and butterfly wings, and the cold green-blue warms towards gold and rose.
 * All the way through, the original straight-edged skeleton stays visible as thin
 * bright lines inside the new form, calm until the very end, where it pulses.
 * Scrolling back runs the whole thing in reverse.
 */
export function drawBecoming(
  ctx: CanvasRenderingContext2D,
  frame: SceneFrame,
  palette: BecomingPalette,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const reach = Math.hypot(width, height) / 2
  // 0 while the shapes are still rigid and straight, 1 once they are fully organic.
  const morph = easeInOutCubic((progress - MORPH_START) / (MORPH_END - MORPH_START))
  // 0 while the world is cold green-blue, 1 once it has warmed to gold and rose.
  // Rounded to a few steps, so the cached glow picture stays the same for a while
  // instead of a slightly different one on every frame.
  const warmth =
    Math.round(easeInOutCubic((progress - WARM_START) / (WARM_END - WARM_START)) * 12) / 12
  const grow = easeInOutCubic(progress / GROW_END)
  const scale = lerp(SCALE_START, SCALE_END, grow)

  // The hidden skeleton glows faintly the whole way, then swells into a pulse at
  // the very end. Under reduced motion `pulse` is 0, so it simply stays lit.
  const endPulse = smoothstep(PULSE_START, 1, progress)
  const skeletonAlpha = 0.24 + 0.1 * morph + (0.3 + 0.25 * pulse) * endPulse

  // One slow, gentle drift shared by every wedge, so the whole flower turns.
  const turn = time * TURN_RATE + progress * TURN_SWEEP

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)

  paintGlow(ctx, reach, progress, pulse, warmth, palette)

  // On a phone only a spread-out share of each wedge's rings is drawn.
  const keep = detailCount(RINGS.length, frame.detail)

  for (let wedge = 0; wedge < WEDGES; wedge += 1) {
    const angle = turn + wedge * WEDGE_ANGLE
    for (const mirror of [1, -1]) {
      ctx.save()
      ctx.rotate(angle)
      ctx.scale(1, mirror)
      paintWedge(ctx, reach, progress, morph, warmth, skeletonAlpha, pulse, palette, keep)
      ctx.restore()
    }
  }

  ctx.restore()
}

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  return smoothstep(MESSAGE_FADE_IN, MESSAGE_FADE_DONE, progress)
}

/**
 * One half of one wedge: the three rings of shapes that sit between the wedge's
 * centre line and its edge. The mirrored copy in `drawBecoming` completes it.
 */
function paintWedge(
  ctx: CanvasRenderingContext2D,
  reach: number,
  progress: number,
  morph: number,
  warmth: number,
  skeletonAlpha: number,
  pulse: number,
  palette: BecomingPalette,
  keep: number,
): void {
  for (let ring = 0; ring < RINGS.length; ring += 1) {
    // On a phone only a spread-out share of the rings is drawn.
    if (!keepsPiece(ring, RINGS.length, keep)) continue
    const spec = RINGS[ring]

    // Each ring grows a little later than the one inside it, so the rings swell
    // out of step and the bloom spreads instead of snapping out all at once.
    const late = ring * RING_STAGGER
    const ringGrow = easeInOutCubic(clamp01((progress - late) / (GROW_END - late)))
    const ringMorph = easeInOutCubic(
      clamp01((progress - late - MORPH_START) / (MORPH_END - MORPH_START)),
    )

    const swell = 1 + 0.12 * morph * pulse
    const out = (spec.out + BLOOM_SPREAD * morph * ringGrow) * reach
    const radius = spec.size * reach * lerp(0.7, 1.12, ringMorph) * swell

    // Every ring finally becomes one of the warm colours; the skeleton wears the
    // blossom rose, so it is the last cold thing to bloom.
    const colour = mixColorsVivid(palette.cold, palette.warm[spec.slot], warmth)
    const skeleton = mixColorsVivid(palette.cold, palette.warm[3], warmth)

    // Rings unfurl in opposite directions as they turn organic, which reads as
    // growth rather than a mechanism.
    const unfurl = ringMorph * 0.6 * (ring % 2 === 0 ? 1 : -1)

    ctx.save()
    ctx.translate(Math.cos(0) * out, Math.sin(0) * out)
    ctx.rotate(unfurl)

    // The bent, blooming shape: a straight polygon that curves and swells.
    traceBloom(ctx, radius, spec.sides, ringMorph, PETAL_BULGE * ringMorph, WING_LEAN * ringMorph)
    const fillAlpha = spec.outline ? lerp(0, 0.38, ringMorph) : lerp(0.32, 0.44, ringMorph)
    ctx.fillStyle = withAlpha(colour, fillAlpha)
    ctx.fill()

    // Thin bright edge, added on top so the flat fills stay saturated.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(ctx, colour, 0.85, Math.max(1.1, radius * 0.02), Math.max(4, radius * 0.1))
    ctx.restore()

    // The original geometry, still there inside the new form: a straight-edged
    // skeleton of thin bright lines that glows faintly all the way to the end.
    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    tracePolygon(ctx, radius, spec.sides)
    ctx.lineWidth = Math.max(1, reach * 0.0022)
    ctx.strokeStyle = withAlpha(skeleton, skeletonAlpha)
    ctx.stroke()
    ctx.restore()

    ctx.restore()
  }
}

/** Soft coloured halo behind everything, so the bloom has something to grow out of. */
function paintGlow(
  ctx: CanvasRenderingContext2D,
  reach: number,
  progress: number,
  pulse: number,
  warmth: number,
  palette: BecomingPalette,
): void {
  const strength = 0.28 + 0.55 * progress + 0.06 * pulse
  const core = mixColorsVivid(palette.cold, palette.warm[0], warmth)
  const leaf = mixColorsVivid(palette.cold, palette.warm[1], warmth)
  const blossom = mixColorsVivid(palette.cold, palette.warm[3], warmth)

  // The three colours depend only on the palette and the rounded warmth, so the
  // glow is drawn from a cached picture instead of a fresh gradient every frame.
  drawGlow(
    ctx,
    reach * lerp(0.5, 1.15, progress),
    [
      [0, withAlpha(core, 0.4)],
      [0.45, withAlpha(leaf, 0.22)],
      [0.75, withAlpha(blossom, 0.14)],
      [1, withAlpha(blossom, 0)],
    ],
    strength,
  )
}

/**
 * Traces a closed shape whose corners can be anything from dead sharp to fully
 * round. At `roundness` 0 it is a straight-sided polygon; at 1 it becomes a smooth
 * curve through the edges. `bulge` swells alternating corners in and out, turning
 * the smooth end of that range into a lobed petal or leaf, and `lean` pulls the
 * shape sideways so it curls like a butterfly wing.
 */
export function traceBloom(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  roundness: number,
  bulge: number,
  lean: number,
): void {
  const round = clamp01(roundness)

  const vertex = (index: number): [number, number] => {
    const angle = (index / sides) * Math.PI * 2
    const grow = 1 + bulge * Math.cos(index * Math.PI)
    const x = Math.cos(angle) * radius * grow
    const y = Math.sin(angle) * radius * grow
    return [x + lean * radius * Math.sin(angle), y]
  }

  const along = (index: number, toward: number, t: number): [number, number] => {
    const [ax, ay] = vertex(index)
    const [bx, by] = vertex(toward)
    return [lerp(ax, bx, t), lerp(ay, by, t)]
  }

  ctx.beginPath()
  const start = along(0, 1, round * 0.5)
  ctx.moveTo(start[0], start[1])

  for (let i = 0; i < sides; i += 1) {
    const entry = along(i, i + 1, round * 0.5)
    const exit = along(i, i + 1, 1 - round * 0.5)
    ctx.lineTo(entry[0], entry[1])
    ctx.lineTo(exit[0], exit[1])

    const [cornerX, cornerY] = vertex(i + 1)
    const next = along(i + 1, i + 2, round * 0.5)
    ctx.quadraticCurveTo(cornerX, cornerY, next[0], next[1])
  }

  ctx.closePath()
}
