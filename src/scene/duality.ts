import type { SceneFrame } from './frame'
import { drawGlow } from './glow'
import { clamp01, detailCount, easeInOutCubic, easeOutCubic, keepsPiece, lerp, smoothstep } from './math'
import { mixColorsVivid, withAlpha, type DualityPalette } from './palette'
import { strokeNeon } from './shapes'

/** Twelve wedges around the centre: a true radial kaleidoscope. */
const WEDGES = 12

/** The angle of one wedge. */
const WEDGE_ANGLE = (Math.PI * 2) / WEDGES

/**
 * Where the shapes sit inside a wedge, as shares of the screen's reach.
 * `along` is how far across the wedge the shape sits, where 0 is the centre
 * line and -0.5 / 0.5 are its edges. `out` is the distance from the centre and
 * `size` the shape's own radius. The three `along: 0` entries are the rings.
 */
const PLACEMENTS = [
  { along: 0, out: 0.2, size: 0.115 },
  { along: 0, out: 0.46, size: 0.16 },
  { along: 0, out: 0.73, size: 0.205 },
  { along: 0.3, out: 0.6, size: 0.1 },
  { along: -0.3, out: 0.6, size: 0.1 },
]

/** Both kinds are six-sided: only their roundness and bulge differ at the start. */
const SIDES = 6
const ROUND_ORGANIC = 1
const ROUND_RIGID = 0
const ROUND_BALANCE = 0.5

/** How far the warm shapes swell into petals at the start; it fades as they sharpen. */
const PETAL_BULGE = 0.4

/** How big the whole pattern is at the start and once it fills the screen. */
const SCALE_START = 0.5
const SCALE_END = 1
const GROW_END = 0.72

/** Where the two kinds begin to balance, and where they have finished. */
const MIRROR_START = 0.05
const MIRROR_END = 0.85

/** How far the warm and cool rings swing apart, and how slowly they do it. */
const SWAY = WEDGE_ANGLE * 0.32
const SWAY_RATE = 0.22

/** How fast each shape turns in place, before the two rings lock together. */
const SPIN_RATE = 0.22

/** When the closing line fades in, once the halves are clearly reaching for each other. */
const MESSAGE_FADE_IN = 0.3
const MESSAGE_FADE_DONE = 0.62

/**
 * Paints one frame of the Duality scene. Pure draw code, no React and no state.
 *
 * Twelve wedges ring the centre, alternating warm, soft petals with cool, sharp
 * shards, so every part of the screen shows both. Scrolling grows the pattern
 * out to fill the screen, sharpens the petals and softens the shards, swaps the
 * two colour families over, and slows the counter-rotation until the two rings
 * lock into one symmetrical, glowing kaleidoscope. Scrolling back runs it back.
 */
export function drawDuality(
  ctx: CanvasRenderingContext2D,
  frame: SceneFrame,
  palette: DualityPalette,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const reach = Math.hypot(width, height) / 2
  // 0 at the start (two different kinds) to 1 at the end (one balanced mirror).
  const mirror = easeInOutCubic((progress - MIRROR_START) / (MIRROR_END - MIRROR_START))
  // Starts already large and grows straight away, so the hand-off from Infinity
  // never leaves a long stretch of near-black with a tiny pattern in it.
  const grow = easeOutCubic(progress / GROW_END)
  const scale = lerp(SCALE_START, SCALE_END, grow)
  const counter = 1 - mirror

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.scale(scale, scale)

  paintGlow(ctx, reach, progress, pulse, palette)

  // The whole pattern drifts slowly one way, while the warm and cool rings swing
  // gently against each other until `counter` reaches 0 and they lock.
  const turn = time * 0.04
  const sway = Math.sin(time * SWAY_RATE) * SWAY * counter
  const spin = time * SPIN_RATE * counter
  // On a phone each wedge paints a spread-out share of its shapes, so the twelve
  // wedges stay a perfect ring but the whole pattern is lighter.
  const keep = detailCount(PLACEMENTS.length, frame.detail)

  for (let wedge = 0; wedge < WEDGES; wedge += 1) {
    const warm = wedge % 2 === 0
    ctx.save()
    ctx.rotate(turn + wedge * WEDGE_ANGLE + (warm ? sway : -sway))
    paintWedge(ctx, warm, reach, mirror, spin, palette, keep)
    ctx.restore()
  }

  paintRays(ctx, reach, turn, mirror, pulse, palette)
  ctx.restore()
}

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  return smoothstep(MESSAGE_FADE_IN, MESSAGE_FADE_DONE, progress)
}

/**
 * One wedge's worth of shapes. The warm wedges are smooth, bulging petals; the
 * cool wedges are hard-edged shards. As `mirror` rises both travel to the same
 * middle form, and their colours cross over to the other family.
 */
function paintWedge(
  ctx: CanvasRenderingContext2D,
  warm: boolean,
  reach: number,
  mirror: number,
  spin: number,
  palette: DualityPalette,
  keep: number,
): void {
  const roundness = lerp(warm ? ROUND_ORGANIC : ROUND_RIGID, ROUND_BALANCE, mirror)
  const bulge = warm ? lerp(PETAL_BULGE, 0, mirror) : 0
  const dir = warm ? 1 : -1

  for (let i = 0; i < PLACEMENTS.length; i += 1) {
    // On a phone only a spread-out share of the placements is drawn.
    if (!keepsPiece(i, PLACEMENTS.length, keep)) continue
    const place = PLACEMENTS[i]
    const angle = place.along * WEDGE_ANGLE
    const x = Math.cos(angle) * place.out * reach
    const y = Math.sin(angle) * place.out * reach
    const radius = place.size * reach

    // Colours cross the divide: at full mirror the warm wedges wear the cool
    // colours and the cool wedges wear the warm ones.
    const slot = i % 3
    const colour = warm
      ? mixColorsVivid(palette.warm[slot], palette.cool[slot], mirror)
      : mixColorsVivid(palette.cool[slot], palette.warm[slot], mirror)

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(dir * spin + i * 0.5)

    traceBlend(ctx, radius, SIDES, roundness, bulge)
    ctx.fillStyle = withAlpha(colour, 0.3)
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(ctx, colour, 0.85, Math.max(1.2, radius * 0.02), Math.max(4, radius * 0.1))
    ctx.restore()
  }
}

/**
 * A bright seam of light rays along every boundary between a warm and a cool
 * wedge. It is dark at the start and brightens as the two kinds balance.
 */
function paintRays(
  ctx: CanvasRenderingContext2D,
  reach: number,
  turn: number,
  mirror: number,
  pulse: number,
  palette: DualityPalette,
): void {
  const glow = smoothstep(0.2, 0.95, mirror) * (0.8 + 0.2 * pulse)
  if (glow <= 0.01) return

  const colour = mixColorsVivid(palette.warm[0], palette.cool[2], 0.5)
  const length = reach * 1.3

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineWidth = Math.max(1, reach * 0.005)
  ctx.strokeStyle = withAlpha(colour, 0.5 * glow)

  // Each boundary is shared by two wedges, so one line through the centre
  // carries a ray on both sides of it.
  ctx.beginPath()
  for (let k = 0; k < WEDGES; k += 1) {
    const angle = turn + (k + 0.5) * WEDGE_ANGLE
    const x = Math.cos(angle) * length
    const y = Math.sin(angle) * length
    ctx.moveTo(-x, -y)
    ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.restore()
}

/** Soft coloured halo behind everything, so the shapes have something to bloom out of. */
function paintGlow(
  ctx: CanvasRenderingContext2D,
  reach: number,
  progress: number,
  pulse: number,
  palette: DualityPalette,
): void {
  const strength = 0.3 + 0.6 * progress + 0.06 * pulse
  // A balanced centre colour between the two families, with a warm shoulder and a
  // cool shoulder. All four are fixed for a palette, so the glow is drawn from a
  // cached picture rather than a fresh gradient every frame.
  drawGlow(
    ctx,
    reach * lerp(0.55, 1.15, progress),
    [
      [0, withAlpha(mixColorsVivid(palette.warm[0], palette.cool[1], 0.5), 0.42)],
      [0.4, withAlpha(palette.warm[2], 0.16)],
      [0.72, withAlpha(palette.cool[1], 0.14)],
      [1, withAlpha(palette.cool[1], 0)],
    ],
    strength,
  )
}

/**
 * Traces a closed shape whose corners can be anything from dead sharp to fully
 * round. At `roundness` 0 it is a straight-sided polygon; at 1 it becomes a
 * smooth curve through the edges. `bulge` swells alternating corners in and out,
 * which turns the smooth end of that range into a lobed petal.
 */
export function traceBlend(
  ctx: CanvasRenderingContext2D,
  radius: number,
  sides: number,
  roundness: number,
  bulge: number,
): void {
  const round = clamp01(roundness)

  const vertex = (index: number): [number, number] => {
    const angle = (index / sides) * Math.PI * 2
    const grow = 1 + bulge * Math.cos(index * Math.PI)
    return [Math.cos(angle) * radius * grow, Math.sin(angle) * radius * grow]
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
