import type { SceneFrame } from './frame'
import { drawGlow } from './glow'
import { SEGMENTS } from './kaleidoscope'
import { clamp01, detailCount, easeOutBack, keepsPiece, lerp, smoothstep } from './math'
import { settlePalette, withAlpha, type Palette } from './palette'
import { strokeNeon, traceSharp, type Point } from './shapes'

/** Scroll point where the shards have finished snapping into place. */
const ASSEMBLE_END = 0.7

/** A shard shape: sharp corners, drawn around its own centre, radius ~0.5. */
export const SHARD_SHAPES: Point[][] = [
  [[-0.5, -0.34], [0.52, -0.22], [0.32, 0.46], [-0.44, 0.38]],
  [[-0.48, -0.42], [0.5, 0.12], [0.08, 0.54], [-0.54, 0.08]],
  [[-0.06, -0.5], [0.46, 0.22], [-0.04, 0.52], [-0.46, 0.1]],
]

/** Where each shard sits inside its half-wedge once the pattern is complete. */
type Slot = {
  /** Distance from the centre, as a fraction of the wedge length. */
  distance: number
  /** Position across the wedge, -1 = centre line, 1 = wedge edge. */
  spread: number
  /** Shard size, as a fraction of the wedge length. */
  size: number
  /** Extra twist, in radians. */
  turn: number
}

const SLOTS: Slot[] = [
  { distance: 0.32, spread: 0.52, size: 0.3, turn: 0.5 },
  { distance: 0.63, spread: -0.6, size: 0.24, turn: -0.3 },
  { distance: 0.88, spread: 0.16, size: 0.19, turn: 0.9 },
]

/** One shard, with both the place it belongs and the place it starts. */
type Piece = {
  points: Point[]
  /** Which slot of the palette this shard uses. Resolved to a colour when drawn. */
  colorIndex: number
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

/** Places one shard into every wedge and its mirror: the full kaleidoscope. */
function buildPieces(): Piece[] {
  const random = makeRandom(0x5eed1e)
  const halfWedge = Math.PI / SEGMENTS
  const pieces: Piece[] = []

  for (let wedge = 0; wedge < SEGMENTS; wedge += 1) {
    const base = (wedge / SEGMENTS) * Math.PI * 2

    for (const mirror of [1, -1]) {
      SLOTS.forEach((slot, index) => {
        const inside = slot.spread * halfWedge
        const x = Math.cos(inside) * slot.distance
        const y = Math.sin(inside) * slot.distance * mirror

        pieces.push({
          points: SHARD_SHAPES[index % SHARD_SHAPES.length],
          colorIndex: pieces.length % 4,
          homeX: x * Math.cos(base) - y * Math.sin(base),
          homeY: x * Math.sin(base) + y * Math.cos(base),
          homeTurn: base + inside * mirror + slot.turn * mirror,
          homeSize: slot.size,
          scatterX: (random() * 2 - 1) * 0.95,
          scatterY: (random() * 2 - 1) * 0.95,
          scatterTurn: base + (random() * 2 - 1) * Math.PI * 1.4,
          scatterSize: slot.size * (0.45 + random() * 1.15),
          driftSpeed: 0.12 + random() * 0.32,
          driftPhase: random() * Math.PI * 2,
        })
      })
    }
  }

  return pieces
}

const PIECES = buildPieces()

/**
 * Paints one frame of the Chaos scene. Pure draw code, no React and no state.
 * `palette` supplies every colour, and it cools towards its second half as the
 * shards settle: raw red and orange shift into magenta and gold.
 */
export function drawChaos(
  ctx: CanvasRenderingContext2D,
  frame: SceneFrame,
  palette: Palette,
): void {
  const progress = clamp01(frame.progress)
  const { width, height, time, pulse } = frame

  ctx.clearRect(0, 0, width, height)
  if (width <= 0 || height <= 0) return

  const reach = Math.hypot(width, height) / 2
  // Snap eases past 1 on purpose: the shards overshoot then settle, like a click.
  const snap = easeOutBack(progress / ASSEMBLE_END)
  const settled = clamp01(snap)
  // The shards cool towards the palette's second half as they settle. Rounding how
  // far along they are to a few steps keeps the cached halo picture the same for a
  // while, instead of a slightly different one on every single frame.
  const cooling = Math.round(settled * 10) / 10
  const settledPalette = settlePalette(palette, cooling)
  const breath = 1 + 0.035 * pulse * settled
  const drift = (1 - settled) * reach * 0.05

  ctx.save()
  ctx.translate(width / 2, height / 2)
  paintHalo(ctx, reach, settled, pulse, settledPalette)

  ctx.globalCompositeOperation = 'source-over'
  ctx.rotate(time * 0.05 * settled)

  // On a phone only a spread-out share of the shards is drawn per frame.
  const keep = detailCount(PIECES.length, frame.detail)
  for (let index = 0; index < PIECES.length; index += 1) {
    if (!keepsPiece(index, PIECES.length, keep)) continue
    const piece = PIECES[index]
    const color = settledPalette[piece.colorIndex]
    const x =
      lerp(piece.scatterX, piece.homeX, snap) * reach +
      Math.sin(time * piece.driftSpeed + piece.driftPhase) * drift
    const y =
      lerp(piece.scatterY, piece.homeY, snap) * reach +
      Math.cos(time * piece.driftSpeed * 0.8 + piece.driftPhase) * drift
    const turn = lerp(piece.scatterTurn, piece.homeTurn, snap)
    const size = lerp(piece.scatterSize, piece.homeSize, snap) * reach * breath

    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(turn)
    ctx.scale(size, size)

    traceSharp(ctx, piece.points)
    ctx.fillStyle = withAlpha(color, 0.42)
    ctx.fill()

    ctx.globalCompositeOperation = 'lighter'
    strokeNeon(ctx, color, 0.95, 1.6 / size, 5 / size)
    ctx.restore()
  }

  ctx.restore()
}

/** Soft coloured light behind the shards, growing as they come together. */
function paintHalo(
  ctx: CanvasRenderingContext2D,
  reach: number,
  settled: number,
  pulse: number,
  palette: Palette,
): void {
  const strength = 0.12 + 0.55 * settled + 0.05 * pulse
  // The colours are fixed for a given palette, so the glow comes from a cached
  // picture; only how strongly it is laid down changes from frame to frame.
  drawGlow(
    ctx,
    reach * lerp(0.2, 1.05, settled),
    [
      [0, withAlpha(palette[0], 0.4)],
      [0.4, withAlpha(palette[1], 0.24)],
      [0.75, withAlpha(palette[2], 0.1)],
      [1, withAlpha(palette[2], 0)],
    ],
    strength,
  )
}

/**
 * When the message fades in, as a share of the way the shards travel towards
 * snapping together: it starts at 35% and is fully shown by 60%, so you can read
 * it while the pieces are still settling.
 */
const MESSAGE_FADE_START = 0.35
const MESSAGE_FADE_DONE = 0.6

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  return smoothstep(
    ASSEMBLE_END * MESSAGE_FADE_START,
    ASSEMBLE_END * MESSAGE_FADE_DONE,
    progress,
  )
}
