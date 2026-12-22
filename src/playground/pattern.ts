import { lerp, rad } from '../scene/math'
import { mixColorsVivid, PLAYGROUND_PALETTES, type Palette, type Universe } from '../scene/palette'

/**
 * Everything that decides one pattern. Kept as plain data so the controls map
 * straight onto it, and so a pattern can be saved, shared or tested later.
 */
export type PlaygroundSettings = {
  /** How many mirrored wedges the kaleidoscope is folded from, 4..16. */
  symmetry: number
  /** How far the whole pattern is turned, in degrees, 0..180. */
  rotation: number
  /** How many rings of shapes to ask for, 1..8. */
  complexity: number
  /** Which colour universe to draw in. Colour only: it never moves a shape. */
  universe: Universe
  /** The variation number. Same settings and same seed always give the same pattern. */
  seed: number
}

/**
 * One shape's recipe, written in the space of a single half-wedge: the wedge's
 * centre line runs along angle 0 and its outer edge runs along angle
 * `π / segments`. Nothing here knows about pixels or colours, so it can be
 * checked without a canvas.
 */
export type PatternShape = {
  /** Which ring it belongs to, 0 = innermost. Keeps the rings drifting apart. */
  ring: number
  /** Distance from the centre, as a share of the pattern's reach (0..1). */
  distance: number
  /** Where it sits across the half-wedge: -1 is the centre line, 1 the outer edge. */
  spread: number
  /** Size, as a share of the reach. */
  size: number
  /** Corner count. */
  sides: number
  /** Extra turn of the shape around its own centre, in radians. */
  turn: number
  /** How rounded the corners are, 0 = crisp, 1 = soft. */
  roundness: number
  /** How much opposite corners swell, which makes stars and petals. */
  bulge: number
  /** How much the shape leans sideways. */
  lean: number
  /** Which palette slot, 0..3, the shape starts on. */
  colour: number
}

/** A finished pattern: the shapes of one half-wedge, plus how to repeat them. */
export type Pattern = {
  /** The settings, rounded into the range each control actually offers. */
  settings: PlaygroundSettings
  /** The four colours this variation draws in: the universe's family, twisted by the seed. */
  palette: Palette
  /** How many wedges to fold the half-wedge into. */
  segments: number
  /** The pattern's base turn, in radians. */
  rotation: number
  /** How many rings survived the shape budget. */
  rings: number
  /** The half-wedge. Repeat and mirror it around the centre for the whole pattern. */
  shapes: PatternShape[]
}

/** What each control allows. Shared with the sliders so they can never disagree. */
export const LIMITS = {
  symmetry: { min: 4, max: 16 },
  rotation: { min: 0, max: 180 },
  complexity: { min: 1, max: 8 },
} as const

/**
 * The most shapes one frame may draw. Each wedge draws its half-wedge twice (once
 * mirrored), so the count is `segments × 2 × rings`; the rings are trimmed until
 * that fits, which keeps a busy pattern smooth on a phone.
 */
export const MAX_SHAPES = 150

/** The seed is a plain number; this is its ceiling, so a link can never carry a silly value. */
export const MAX_SEED = 0xffffff

/**
 * Keeps the colour draw on its own stream, away from the shapes' stream. That way
 * the twist a seed gives the colours never disturbs where the shapes land.
 */
const PALETTE_SALT = 0x9e3779b9

/** A quiet starting pattern: ten wedges, five rings, the opening world's colours. */
export const DEFAULT_SETTINGS: PlaygroundSettings = {
  symmetry: 10,
  rotation: 0,
  complexity: 5,
  universe: 'cosmic',
  seed: 1,
}

/** Distance of the innermost and outermost ring, as a share of the reach. */
const INNER = 0.18
const EDGE = 0.98

/** A small, repeatable random number generator, so a seed always draws the same thing. */
function makeRandom(seed: number): () => number {
  let state = seed >>> 0
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0
    return state / 4294967296
  }
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/** The recipe for one shape. Always draws the same number of times, so a shape
 *  never changes just because a neighbour does. */
function makeShape(random: () => number, ring: number, rings: number): PatternShape {
  // Every value gets its own draw, so nothing is secretly tied to anything else.
  const distanceRoll = random()
  const sizeRoll = random()
  const sidesRoll = random()
  const roundRoll = random()
  const roundExtra = random()
  const bulgeRoll = random()
  const leanRoll = random()
  const spreadRoll = random()
  const turnRoll = random()
  const colourRoll = random()

  const along = rings > 1 ? ring / (rings - 1) : 0.5
  const distance = lerp(INNER, EDGE, along) + (distanceRoll - 0.5) * 0.06
  const size = distance * lerp(0.28, 0.58, sizeRoll)
  const sides = 3 + Math.floor(sidesRoll * 5)
  // Half the shapes stay crisp, the other half soften into petals and stars.
  const roundness = roundRoll < 0.5 ? 0 : lerp(0.5, 1, roundExtra)
  const bulge = roundness === 0 ? bulgeRoll * 0.18 : bulgeRoll * 0.42
  const lean = (leanRoll * 2 - 1) * 0.22
  const spread = (spreadRoll * 2 - 1) * 0.7
  const turn = turnRoll * Math.PI * 2
  const colour = Math.floor(colourRoll * 4)

  return {
    ring,
    distance: clamp(distance, 0.05, 1),
    spread,
    size,
    sides,
    turn,
    roundness,
    bulge,
    lean,
    colour,
  }
}

/**
 * The four colours one variation draws in.
 *
 * The universe picks the family, but the seed gives the set a small twist: it
 * decides which of the four colours comes first and leans each colour a little way
 * toward its neighbour. Two variations in the same universe therefore never look
 * alike, and yet the same universe with the same seed always gives the same colours.
 *
 * The lean uses the vivid blend, which travels the short way round the colour
 * wheel and keeps saturation up, so a colourful universe stays vivid instead of
 * sliding towards grey. Monochrome has no hue to turn, so it simply shifts shade.
 */
function makePalette(universe: Universe, seed: number): Palette {
  const base = PLAYGROUND_PALETTES[universe]
  const random = makeRandom(seed ^ PALETTE_SALT)
  const start = Math.floor(random() * base.length)
  const lean = lerp(0.06, 0.22, random())

  const turned: readonly [string, string, string, string] = [
    base[start],
    base[(start + 1) % base.length],
    base[(start + 2) % base.length],
    base[(start + 3) % base.length],
  ]

  return [
    mixColorsVivid(turned[0], turned[1], lean),
    mixColorsVivid(turned[1], turned[2], lean),
    mixColorsVivid(turned[2], turned[3], lean),
    mixColorsVivid(turned[3], turned[0], lean),
  ]
}

/**
 * Turns settings plus a seed into a pattern. This is a pure function: the same
 * settings and seed always give the same shapes, in the same places, in the same
 * colours, with no canvas and no React involved.
 *
 * Only the seed feeds the randomness, so `rotation` simply turns the pattern,
 * `symmetry` repeats it more or fewer times and `complexity` adds rings outward.
 * Changing those never shuffles the pattern or its colours underneath you.
 */
export function buildPattern(settings: PlaygroundSettings): Pattern {
  const normalized: PlaygroundSettings = {
    symmetry: Math.round(clamp(settings.symmetry, LIMITS.symmetry.min, LIMITS.symmetry.max)),
    rotation: Math.round(clamp(settings.rotation, LIMITS.rotation.min, LIMITS.rotation.max)),
    complexity: Math.round(clamp(settings.complexity, LIMITS.complexity.min, LIMITS.complexity.max)),
    universe: settings.universe,
    seed: settings.seed >>> 0,
  }

  const perRing = normalized.symmetry * 2
  const rings = Math.max(1, Math.min(normalized.complexity, Math.floor(MAX_SHAPES / perRing)))

  const random = makeRandom(normalized.seed)
  const shapes: PatternShape[] = []
  for (let ring = 0; ring < rings; ring += 1) {
    shapes.push(makeShape(random, ring, rings))
  }

  return {
    settings: normalized,
    palette: makePalette(normalized.universe, normalized.seed),
    segments: normalized.symmetry,
    rotation: rad(normalized.rotation),
    rings,
    shapes,
  }
}
