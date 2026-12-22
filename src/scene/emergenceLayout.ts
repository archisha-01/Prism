import { SHARD_SHAPES } from './chaos'

/** Twelve wedges around the centre; each is mirrored, giving one full kaleidoscope. */
const WEDGES = 12

/** The four kinds of shape, one echoing each earlier world. */
export const SHARD = 0
export const HEXAGON = 1
export const PETAL = 2
export const LEAF = 3

/**
 * One place inside a half-wedge that a kind of piece can take. `distance` is out
 * from the centre, `spread` is the position across the wedge (-1 is the centre
 * line), `size` the piece's own radius and `turn` an extra twist. All as shares
 * of the screen's reach, so the layout does not care how big the screen is.
 */
type Slot = {
  distance: number
  spread: number
  size: number
  turn: number
}

/** The four positions inside a half-wedge, one per kind of piece. */
const SLOTS: Slot[] = [
  { distance: 0.38, spread: 0.6, size: 0.19, turn: 0.5 },
  { distance: 0.66, spread: -0.6, size: 0.16, turn: 0.1 },
  { distance: 0.92, spread: 0.16, size: 0.15, turn: 1 },
  { distance: 0.22, spread: -0.4, size: 0.13, turn: -0.6 },
]

/** A piece of an earlier world: where it belongs, and where it starts out in the dark. */
export type EmergencePiece = {
  /** Which of the four earlier worlds this piece echoes: SHARD, HEXAGON, PETAL or LEAF. */
  kind: number
  /** Which shard outline to use, for the Chaos echoes. */
  shard: number
  /** Which of the palette's accent colours this echo borrows. */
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

/** Everything one seed decides: where every piece sits, and which way it swirls. */
export type EmergenceLayout = {
  /**
   * One echo of every earlier world in every wedge and its mirror. Twelve wedges
   * times two mirrors times four kinds gives ninety-six pieces, safely under the
   * one-hundred-and-twenty shape cap.
   */
  pieces: EmergencePiece[]
  /** +1 or -1: which way the whole pattern turns as it settles. */
  swirl: number
}

/** A small, repeatable random number generator, so the same seed always gives the same layout. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

/** Shuffles a copy of `items`, so a seed can reorder the slots and the accent colours. */
function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = items.slice()
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1))
    const swap = out[i]
    out[i] = out[j]
    out[j] = swap
  }
  return out
}

/** Keeps a nudged value inside a sane range. */
function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/**
 * Lays out the Emergence kaleidoscope for one seed: which kind of piece takes
 * which place in every wedge, how far out it sits, how big it is and how it is
 * turned, where it scatters in from, which way the whole pattern swirls, and the
 * order the four accent colours appear in.
 *
 * Plain TypeScript, with no React and no canvas, so it can be tested on its own.
 * The same seed always returns exactly the same arrangement.
 */
export function buildEmergenceLayout(seed: number): EmergenceLayout {
  const random = makeRandom(seed)
  const halfWedge = Math.PI / WEDGES

  // Every seed trades the four kinds of piece around the four slots, so each kind
  // takes a different place, and reshuffles which accent colour each piece borrows.
  const kinds = shuffle([SHARD, HEXAGON, PETAL, LEAF], random)
  const echoes = shuffle([0, 1, 2, 3], random)

  // Nudge each slot a little, so no two seeds use exactly the same distances,
  // sizes or turns.
  const slots: Slot[] = SLOTS.map((slot) => ({
    distance: clamp(slot.distance + (random() * 2 - 1) * 0.08, 0.14, 0.98),
    spread: clamp(slot.spread + (random() * 2 - 1) * 0.18, -0.95, 0.95),
    size: slot.size * (0.78 + random() * 0.5),
    turn: slot.turn + (random() * 2 - 1) * 0.9,
  }))

  // Which way the pattern turns as it comes together.
  const swirl = random() < 0.5 ? 1 : -1

  const pieces: EmergencePiece[] = []

  for (let wedge = 0; wedge < WEDGES; wedge += 1) {
    const base = (wedge / WEDGES) * Math.PI * 2

    for (const mirror of [1, -1]) {
      slots.forEach((slot, index) => {
        const inside = slot.spread * halfWedge
        const x = Math.cos(inside) * slot.distance
        const y = Math.sin(inside) * slot.distance * mirror

        pieces.push({
          kind: kinds[index],
          shard: (index + wedge) % SHARD_SHAPES.length,
          echo: echoes[index],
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

  return { pieces, swirl }
}
