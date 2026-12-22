import { clamp01 } from './math'

/** The sprite is built at this size and stretched: a smooth radial glow does not care. */
const SPRITE = 256

/** How many different glow pictures to keep at once before starting over. */
const CACHE_LIMIT = 64

/** One ring of a glow: where it sits along the radius (0..1) and its colour. */
export type GlowStop = readonly [number, string]

/**
 * Every scene paints the same soft radial glow behind its shapes on every frame.
 * A fresh gradient is an expensive object to build, and the picture never actually
 * changes except for its colours, so it is painted once into a small offscreen
 * canvas and then reused. A few are kept at once, because two scenes can be on
 * screen together as you scroll from one to the next.
 */
const sprites = new Map<string, HTMLCanvasElement>()

function glowSprite(stops: readonly GlowStop[]): HTMLCanvasElement {
  const key = stops.map(([at, colour]) => `${at}:${colour}`).join('|')
  const cached = sprites.get(key)
  if (cached) return cached

  const canvas = document.createElement('canvas')
  canvas.width = SPRITE
  canvas.height = SPRITE
  const ctx = canvas.getContext('2d')
  if (ctx) {
    const half = SPRITE / 2
    const gradient = ctx.createRadialGradient(half, half, 0, half, half, half)
    for (const [at, colour] of stops) gradient.addColorStop(at, colour)
    ctx.fillStyle = gradient
    ctx.fillRect(0, 0, SPRITE, SPRITE)
  }

  if (sprites.size >= CACHE_LIMIT) sprites.clear()
  sprites.set(key, canvas)
  return canvas
}

/**
 * Paints a soft radial glow, centred on the current origin, out to `radius`.
 * It is added on top of whatever is already there, so `alpha` simply scales the
 * whole picture. This replaces building a fresh radial gradient every frame.
 */
export function drawGlow(
  ctx: CanvasRenderingContext2D,
  radius: number,
  stops: readonly GlowStop[],
  alpha: number,
): void {
  const strength = clamp01(alpha)
  if (strength <= 0.002 || radius <= 0) return

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.globalAlpha = strength
  ctx.drawImage(glowSprite(stops), -radius, -radius, radius * 2, radius * 2)
  ctx.restore()
}
