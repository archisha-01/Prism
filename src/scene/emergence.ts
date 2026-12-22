import { traceBloom } from './becoming'
import { SHARD_SHAPES } from './chaos'
import { traceBlend } from './duality'
import type { SceneFrame } from './frame'
import { clamp01, easeInOutCubic, easeOutCubic, lerp, smoothstep } from './math'
import { mixColorsVivid, withAlpha, type EmergencePalette } from './palette'
import { strokeNeon, tracePolygon, traceSharp, type Point } from './shapes'

/** Twelve wedges around the centre; each is mirrored, giving one full kaleidoscope. */
const WEDGES = 12

/** The four kinds of shape, one echoing each earlier world. */
const SHARD = 0
const HEXAGON = 1
const PETAL = 2
const LEAF = 3

/** A hexagon standing on a point, and how round the petal and leaf are drawn. */
const HEX_TURN = -Math.PI / 2
const PETAL_BULGE = 0.42
const LEAF_BULGE = 0.5
const LEAF_LEAN = 0.28

/**
 * Where each kind of shape sits inside its half-wedge. `distance` is out from the
 * centre and `size` the shape's own radius, both as shares of the screen's reach;
 * `spread` is the position across the wedge (-1 is the centre line) and `turn` an
 * extra twist. One slot per kind, so every wedge mixes all four earlier worlds.
 */
type Slot = {
  kind: number
  distance: number
  spread: number
  size: number
  turn: number
}

const SLOTS: Slot[] = [
  { kind: SHARD, distance: 0.38, spread: 0.6, size: 0.19, turn: 0.5 },
  { kind: HEXAGON, distance: 0.66, spread: -0.6, size: 0.16, turn: 0.1 },
  { kind: PETAL, distance: 0.92, spread: 0.16, size: 0.15, turn: 1 },
  { kind: LEAF, distance: 0.22, spread: -0.4, size: 0.13, turn: -0.6 },
]

/** The point of the scroll where the pieces have finished settling into place. */
const ASSEMBLE_END = 0.7

/** Where the assembled pattern starts to glow, and where it shines brightest. */
const BRIGHT_START = 0.35
const BRIGHT_PEAK = 0.7

/** The last quarter of the scroll: everything dissolves into soft light and fades. */
const DISSOLVE_START = 0.75
const DISSOLVE_END = 1

/** How far the whole pattern swirls before it settles, and its calm final spin. */
const TURN_SWIRL = Math.PI * 1.4
const SPIN_RATE = 0.05

/** How many light rays flow out of the core, and how big the core grows. */
const RAY_COUNT = 12
const CORE_RADIUS = 0.5

/** When the closing line fades in, as the pieces settle, and out, as it dissolves. */
const MESSAGE_FADE_IN = 0.24
const MESSAGE_FADE_DONE = 0.56
const MESSAGE_FADE_OUT = 0.84
const MESSAGE_FADE_GONE = 0.97

/** A piece of an earlier world: where it belongs, and where it starts out in the dark. */
type Piece = {
  kind: number
  /** Which shard outline to use, for the Chaos echoes. */
  shard: number
  /** Which earlier world's accent colours this echo. */
  echo: number
  homeX: number
  homeY: number
  homeTurn: number
  homeSize: number
  scatterX: number
  scatterY: number
  scatterTurn: number
  scatterSize: number
  driftSpeed: number
  driftPhase: number
}

/** A small, repeatable random number generator so the scatter is the same every visit. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** Places one echo of every earlier world into every wedge and its mirror. */
function buildPieces(): Piece[] {
  const random = makeRandom(0x0e3e6e)
  const halfWedge = Math.PI / WEDGES
  const pieces: Piece[] = []

  for (let wedge = 0; wedge < WEDGES; wedge += 1) {
    const base = (wedge / WEDGES) * Math.PI * 2

    for (const mirror of [1, -1]) {
      SLOTS.forEach((slot, index) => {
        const inside = slot.spread * halfWedge
        const x = Math.cos(inside) * slot.distance
        const y = Math.sin(inside) * slot.distance * mirror

        pieces.push({
          kind: slot.kind,
          shard: (index + wedge) % SHARD_SHAPES.length,
          echo: index,
          homeX: x * Math.cos(base) - y * Math.sin(base),
          homeY: x * Math.sin(base) + y * Math.cos(base),
          homeTurn: base + inside * mirror + slot.turn * mirror,
          homeSize: slot.size,
          scatterX: (random() * 2 - 1) * 0.78,
          scatterY: (random() * 2 - 1) * 0.78,
          scatterTurn: base + (random() * 2 - 1) * Math.PI * 1.4,
          scatterSize: slot.size * (0.4 + random() * 0.5),
          driftSpeed: 0.1 + random() * 0.3,
          driftPhase: random() * Math.PI * 2,
        })
      })
    }
  }

  return pieces
}

const PIECES = buildPieces()

/**
 * Paints one frame of the Emergence scene. Pure draw code, no React and no state.
 *
 * The screen starts dark, with small echoes of every earlier world drifting in: a
 * Chaos shard, an Infinity hexagon, a Duality petal and a Becoming leaf. Scrolling
 * swirls them inward and arranges them into a twelve-wedge kaleidoscope that mixes
 * all four, the rotation easing from fast to calm as they find their places. Around
 * the 70% mark the pattern shines brightest, with a warm golden-white core and rays
 * flowing out, and in the last quarter it dissolves into soft light and fades to
 * near-black. Scrolling back runs the whole thing in reverse.
 */
export function drawEmergence(
  ctx: CanvasRenderingContext2D,
  frame: SceneFrame,
  palette: EmergencePalette,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const reach = Math.hypot(width, height) / 2
  // 0 while the pieces are still scattered, 1 once they have settled into place.
  const settle = easeInOutCubic(clamp01(progress / ASSEMBLE_END))
  // How brightly the pattern burns: it climbs to a peak around the 70% mark.
  const bright =
    smoothstep(BRIGHT_START, BRIGHT_PEAK, progress) *
    (1 - smoothstep(DISSOLVE_START, DISSOLVE_END, progress))
  // The last quarter: the pattern turns into soft light and fades to near-black.
  const dissolve = smoothstep(DISSOLVE_START, DISSOLVE_END, progress)
  const life = 1 - dissolve

  // Rotation starts fast and eases out to a calm, steady spin.
  const turn = easeOutCubic(progress) * TURN_SWIRL + time * SPIN_RATE
  // While the pieces are loose they drift a little, so the dark screen stays alive.
  const drift = (1 - settle) * reach * 0.04

  ctx.save()
  ctx.translate(width / 2, height / 2)
  ctx.rotate(turn)

  paintHalo(ctx, reach, bright, life, pulse, palette)

  for (const piece of PIECES) {
    // Each echo keeps its own world's accent, warming towards the light as it shines.
    const colour = mixColorsVivid(
      palette.echoes[piece.echo],
      palette.light[1],
      bright * 0.35 + dissolve * 0.6,
    )
    const x =
      lerp(piece.scatterX, piece.homeX, settle) * reach +
      Math.sin(time * piece.driftSpeed + piece.driftPhase) * drift
    const y =
      lerp(piece.scatterY, piece.homeY, settle) * reach +
      Math.cos(time * piece.driftSpeed * 0.8 + piece.driftPhase) * drift
    const spin = lerp(piece.scatterTurn, piece.homeTurn, settle)
    const size = lerp(piece.scatterSize, piece.homeSize, settle) * reach * (1 + 0.05 * pulse * bright)

    paintPiece(ctx, piece, x, y, spin, size, colour, life)
  }

  paintRays(ctx, reach, bright, life, time, palette)
  paintCore(ctx, reach, bright, life, pulse, palette)
  ctx.restore()
}

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  const fadeIn = smoothstep(MESSAGE_FADE_IN, MESSAGE_FADE_DONE, progress)
  const fadeOut = 1 - smoothstep(MESSAGE_FADE_OUT, MESSAGE_FADE_GONE, progress)
  return fadeIn * fadeOut
}

/** One echo of an earlier world: a flat, saturated shape with a thin neon edge. */
function paintPiece(
  ctx: CanvasRenderingContext2D,
  piece: Piece,
  x: number,
  y: number,
  spin: number,
  size: number,
  colour: string,
  life: number,
): void {
  if (life <= 0.002 || size <= 0.2) return

  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(spin)

  // The shape itself comes from the world it echoes, reused as-is. The pieces are
  // painted normally so the colours stay saturated; only the edges are added on top.
  ctx.globalCompositeOperation = 'source-over'
  traceEcho(ctx, piece.kind, piece.shard, size)
  ctx.fillStyle = withAlpha(colour, 0.42 * life)
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  strokeNeon(
    ctx,
    colour,
    0.92 * life,
    Math.max(1, size * 0.05),
    Math.max(3, size * 0.16),
  )
  ctx.restore()
}

/** Traces one echo shape at a given radius, using the earlier worlds' own shapes. */
function traceEcho(
  ctx: CanvasRenderingContext2D,
  kind: number,
  shard: number,
  radius: number,
): void {
  if (kind === SHARD) {
    // The Chaos shards are drawn at radius ~0.5, so they are scaled up to suit.
    const shape = SHARD_SHAPES[shard]
    traceSharp(
      ctx,
      shape.map(([x, y]): Point => [x * radius * 2, y * radius * 2]),
    )
    return
  }

  if (kind === HEXAGON) {
    tracePolygon(ctx, radius, 6, HEX_TURN)
    return
  }

  if (kind === PETAL) {
    traceBlend(ctx, radius, 6, 1, PETAL_BULGE)
    return
  }

  traceBloom(ctx, radius, 4, 1, LEAF_BULGE, LEAF_LEAN)
}

/** Soft coloured light behind everything, growing as the pieces come together. */
function paintHalo(
  ctx: CanvasRenderingContext2D,
  reach: number,
  bright: number,
  life: number,
  pulse: number,
  palette: EmergencePalette,
): void {
  const strength = (0.05 + 0.75 * bright + 0.05 * pulse) * life
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, reach * (0.5 + 0.7 * bright))
  gradient.addColorStop(0, withAlpha(palette.light[0], 0.42 * strength))
  gradient.addColorStop(0.45, withAlpha(palette.light[1], 0.24 * strength))
  gradient.addColorStop(0.8, withAlpha(palette.echoes[1], 0.1 * strength))
  gradient.addColorStop(1, withAlpha(palette.echoes[1], 0))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = gradient
  ctx.fillRect(-reach, -reach, reach * 2, reach * 2)
  ctx.restore()
}

/** Bright threads of light flowing outwards from the heart of the pattern. */
function paintRays(
  ctx: CanvasRenderingContext2D,
  reach: number,
  bright: number,
  life: number,
  time: number,
  palette: EmergencePalette,
): void {
  const alpha = bright * life
  if (alpha <= 0.01) return

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineCap = 'round'

  for (let ray = 0; ray < RAY_COUNT; ray += 1) {
    const angle = (ray / RAY_COUNT) * Math.PI * 2
    // Each ray breathes at its own pace, so the light flows rather than pulses.
    const flow = 0.5 + 0.5 * Math.sin(time * 0.6 + ray)
    const inner = reach * (0.12 + 0.08 * flow)
    const outer = reach * (0.55 + 0.55 * flow)

    ctx.beginPath()
    ctx.moveTo(Math.cos(angle) * inner, Math.sin(angle) * inner)
    ctx.lineTo(Math.cos(angle) * outer, Math.sin(angle) * outer)
    ctx.lineWidth = Math.max(1, reach * (0.004 + 0.004 * flow))
    ctx.strokeStyle = withAlpha(ray % 2 === 0 ? palette.light[0] : palette.light[1], (0.14 + 0.22 * flow) * alpha)
    ctx.stroke()
  }

  ctx.restore()
}

/** The warm golden-white heart at the centre of the pattern, brightest at the peak. */
function paintCore(
  ctx: CanvasRenderingContext2D,
  reach: number,
  bright: number,
  life: number,
  pulse: number,
  palette: EmergencePalette,
): void {
  const strength = bright * life
  if (strength <= 0.01) return

  const radius = reach * CORE_RADIUS * (1 + 0.08 * pulse)
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius)
  gradient.addColorStop(0, withAlpha(palette.light[1], 0.8 * strength))
  gradient.addColorStop(0.28, withAlpha(palette.light[0], 0.5 * strength))
  gradient.addColorStop(1, withAlpha(palette.light[0], 0))

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.fillStyle = gradient
  ctx.beginPath()
  ctx.arc(0, 0, radius, 0, Math.PI * 2)
  ctx.fill()
  ctx.restore()
}
