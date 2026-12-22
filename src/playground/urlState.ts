import type { Universe } from '../scene/palette'
import { DEFAULT_SETTINGS, LIMITS, MAX_SEED, type PlaygroundSettings } from './pattern'

/**
 * Reading and writing the share link. Plain TypeScript on purpose: no React, and
 * the only thing it touches is the string it is handed, so the same settings
 * always write the same link and the same link always reads back the same
 * settings. That is what makes a shared pattern open exactly as it was made.
 *
 * A link carries five short parameters, in this order:
 *   ?s=12&r=45&c=4&u=sunset&v=427
 *     s symmetry, r rotation, c complexity, u universe, v variation (the seed)
 */

/** The parameter names. Kept to one letter, so a pasted link stays readable. */
const PARAM = {
  symmetry: 's',
  rotation: 'r',
  complexity: 'c',
  universe: 'u',
  seed: 'v',
} as const

/** Every universe a link is allowed to name. Anything else is dropped. */
const UNIVERSES: readonly Universe[] = ['cosmic', 'sunset', 'acid', 'mono']

export type SharedState = {
  /** The settings to start with: whatever the link validly carried, defaults everywhere else. */
  settings: PlaygroundSettings
  /** True when the link carried at least one usable setting, so the visitor meant to land here. */
  shared: boolean
}

function clamp(value: number, min: number, max: number): number {
  return value < min ? min : value > max ? max : value
}

/**
 * A whole number read from the link, or null when it is missing or not a number.
 * There is no "wrong" number here: anything numeric is clamped into the range the
 * control allows, so ?s=999 simply means "as many wedges as allowed".
 */
function readWhole(params: URLSearchParams, key: string, min: number, max: number): number | null {
  const raw = params.get(key)
  if (raw === null || raw.trim() === '') return null
  const value = Number(raw)
  if (!Number.isFinite(value)) return null
  return clamp(Math.round(value), min, max)
}

/**
 * Turns a query string into the settings to start with.
 *
 * The string is untrusted input, so every value is validated, numbers are
 * clamped into range and unknown parameters are ignored. The worst a bad link
 * can do is give you the default pattern; it can never reach the page as markup.
 */
export function readSharedState(search: string): SharedState {
  const params = new URLSearchParams(search)
  const settings: PlaygroundSettings = { ...DEFAULT_SETTINGS }
  let shared = false

  const symmetry = readWhole(params, PARAM.symmetry, LIMITS.symmetry.min, LIMITS.symmetry.max)
  if (symmetry !== null) {
    settings.symmetry = symmetry
    shared = true
  }

  const rotation = readWhole(params, PARAM.rotation, LIMITS.rotation.min, LIMITS.rotation.max)
  if (rotation !== null) {
    settings.rotation = rotation
    shared = true
  }

  const complexity = readWhole(params, PARAM.complexity, LIMITS.complexity.min, LIMITS.complexity.max)
  if (complexity !== null) {
    settings.complexity = complexity
    shared = true
  }

  const universe = params.get(PARAM.universe)
  if (universe !== null && UNIVERSES.includes(universe as Universe)) {
    settings.universe = universe as Universe
    shared = true
  }

  const seed = readWhole(params, PARAM.seed, 0, MAX_SEED)
  if (seed !== null) {
    settings.seed = seed
    shared = true
  }

  return { settings, shared }
}

/**
 * The query string for settings. Always written in the same order, so one pattern
 * always produces one link, character for character.
 */
export function toQuery(settings: PlaygroundSettings): string {
  const params = new URLSearchParams()
  params.set(PARAM.symmetry, String(settings.symmetry))
  params.set(PARAM.rotation, String(settings.rotation))
  params.set(PARAM.complexity, String(settings.complexity))
  params.set(PARAM.universe, settings.universe)
  params.set(PARAM.seed, String(settings.seed))
  return params.toString()
}

/** The full link to copy: the current page, plus the settings that rebuild the pattern. */
export function buildShareUrl(
  settings: PlaygroundSettings,
  origin: string,
  pathname: string,
): string {
  return `${origin}${pathname}?${toQuery(settings)}`
}
