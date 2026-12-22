import type { SceneFrame } from './frame'
import { clamp01, easeInOutCubic, lerp, smoothstep } from './math'
import { mixColors, withAlpha, type DualityPalette } from './palette'
import { strokeNeon } from './shapes'

/** How many shapes each half holds. Kept small so the total draw stays cheap. */
const ARMS_PER_SIDE = 4

/** Every shape is six-sided: soft and lobed on the warm side, hard on the cool side. */
const SIDES = 6

/** Roundness runs from flowing curve (1) to hard corner (0); both halves meet in the middle. */
const ROUND_ORGANIC = 1
const ROUND_RIGID = 0
const ROUND_BALANCE = 0.5

/** How far the warm shapes swell into petals at the start; it fades as they sharpen. */
const PETAL_BULGE = 0.34

/** How far the fan of shapes spreads down the screen, as a share of the height. */
const FAN_SPREAD = 0.34

/** Where the halves begin to mirror, and where they have fully become one. */
const MIRROR_START = 0.05
const MIRROR_END = 0.85

/** When the closing line fades in, once the halves are clearly reaching for each other. */
const MESSAGE_FADE_IN = 0.3
const MESSAGE_FADE_DONE = 0.62

/**
 * Paints one frame of the Duality scene. Pure draw code, no React and no state.
 * The screen is split down the middle: the left half is warm and organic, the
 * right half is cool and rigid. As you scroll they mirror each other, their
 * colours cross the divide, and they settle into one symmetrical kaleidoscope
 * joined by a glowing seam. Scrolling back runs it in reverse.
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

  // 0 at the start (two very different worlds) to 1 at the end (one mirror).
  const mirror = easeInOutCubic((progress - MIRROR_START) / (MIRROR_END - MIRROR_START))
  const spin = time * 0.12
  const reach = Math.hypot(width, height) / 2

  paintBackdrop(ctx, width, height, reach, mirror, pulse, palette)
  paintHalves(ctx, width, height, reach, mirror, spin, palette)
  paintSeam(ctx, width, height, mirror, pulse, palette)
}

/** How visible the closing line should be for a given scroll progress. */
export function messageOpacity(progress: number): number {
  return smoothstep(MESSAGE_FADE_IN, MESSAGE_FADE_DONE, progress)
}

/**
 * The two halves. Each half fans a few shapes out from the middle of the seam,
 * mirrored exactly, so when they converge the two sides read as one form.
 */
function paintHalves(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  reach: number,
  mirror: number,
  spin: number,
  palette: DualityPalette,
): void {
  for (let side = 0; side < 2; side += 1) {
    const warm = side === 0
    const dir = warm ? -1 : 1

    // The warm shapes start as flowing petals; the cool ones start sharp. Both
    // travel to the same middle so the halves end as perfect mirrors.
    const roundness = lerp(warm ? ROUND_ORGANIC : ROUND_RIGID, ROUND_BALANCE, mirror)
    const bulge = warm ? lerp(PETAL_BULGE, 0, mirror) : 0

    for (let i = 0; i < ARMS_PER_SIDE; i += 1) {
      // Where this shape sits: fanned down the screen, further from the seam
      // in the middle so each half bulges outward like a wing.
      const off = (i / (ARMS_PER_SIDE - 1) - 0.5) * 2
      const far = 1 - Math.abs(off)
      const near = Math.abs(off)
      const y = height * 0.5 + off * height * FAN_SPREAD
      const x = width * 0.5 + dir * width * (0.1 + 0.24 * far)
      const radius = reach * (0.05 + 0.07 * far)

      // Colours cross the divide: shapes nearest the seam swap first, and the
      // warm half drifts cool while the cool half drifts warm.
      const slot = i % 3
      const cross = clamp01(mirror * (0.45 + 0.55 * near))
      const colour = warm
        ? mixColors(palette.warm[slot], palette.cool[slot], cross)
        : mixColors(palette.cool[slot], palette.warm[slot], cross)

      const rotation = dir * (i * 0.5 + spin * 0.6)
      paintShape(ctx, x, y, radius, roundness, bulge, rotation, colour)
    }

    paintAccents(ctx, width, height, warm, mirror, palette)
  }
}

/** One lit shape, filled faintly and outlined with the shared neon stroke. */
function paintShape(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  roundness: number,
  bulge: number,
  rotation: number,
  colour: string,
): void {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(rotation)

  traceBlend(ctx, radius, SIDES, roundness, bulge)
  ctx.fillStyle = withAlpha(colour, 0.16)
  ctx.fill()

  ctx.globalCompositeOperation = 'lighter'
  strokeNeon(ctx, colour, 0.85, Math.max(1.2, radius * 0.03), Math.max(4, radius * 0.12))
  ctx.restore()
}

/**
 * The raw edge of each world before they mirror: flowing curves on the warm
 * side, hard straight lines on the cool side. They fade as the halves merge.
 */
function paintAccents(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  warm: boolean,
  mirror: number,
  palette: DualityPalette,
): void {
  const fade = 1 - smoothstep(0.1, 0.85, mirror)
  if (fade <= 0.01) return

  const dir = warm ? -1 : 1
  const startX = width * 0.5 + dir * width * 0.05

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'
  ctx.lineWidth = Math.max(1, Math.hypot(width, height) * 0.002)

  for (let i = 0; i < 3; i += 1) {
    const colour = warm ? palette.warm[i % 3] : palette.cool[i % 3]
    const startY = height * (0.24 + 0.26 * i)
    const endX = width * 0.5 + dir * width * (0.34 + 0.05 * i)
    const endY = height * (0.16 + 0.34 * i)

    ctx.beginPath()
    ctx.moveTo(startX, startY)
    if (warm) {
      // A gentle bow, so the warm edges look like they are flowing.
      const bend = dir * height * 0.06
      ctx.quadraticCurveTo((startX + endX) / 2 + bend, (startY + endY) / 2, endX, endY)
    } else {
      // A dead straight edge, so the cool lines look ruled.
      ctx.lineTo(endX, endY)
    }
    ctx.strokeStyle = withAlpha(colour, 0.5 * fade)
    ctx.stroke()
  }

  ctx.restore()
}

/**
 * The light behind the shapes. The warm half sits on a lifted, glowing field;
 * the cool half stays almost black until a cold ambient seeps in as they balance.
 */
function paintBackdrop(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  reach: number,
  mirror: number,
  pulse: number,
  palette: DualityPalette,
): void {
  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  const warmLight = lerp(1, 0.5, mirror)
  const left = ctx.createRadialGradient(
    width * 0.2, height * 0.5, 0,
    width * 0.2, height * 0.5, reach,
  )
  left.addColorStop(0, withAlpha(palette.warm[0], (0.2 + 0.04 * pulse) * warmLight))
  left.addColorStop(0.5, withAlpha(palette.warm[2], 0.09 * warmLight))
  left.addColorStop(1, withAlpha(palette.warm[0], 0))
  ctx.fillStyle = left
  ctx.fillRect(0, 0, width / 2, height)

  const right = ctx.createRadialGradient(
    width * 0.8, height * 0.5, 0,
    width * 0.8, height * 0.5, reach,
  )
  right.addColorStop(0, withAlpha(palette.cool[1], 0.16 * mirror))
  right.addColorStop(0.5, withAlpha(palette.cool[0], 0.07 * mirror))
  right.addColorStop(1, withAlpha(palette.cool[1], 0))
  ctx.fillStyle = right
  ctx.fillRect(width / 2, 0, width / 2, height)

  // A shared pool of light where the halves meet, growing as they become one.
  const balance = smoothstep(0.35, 1, mirror)
  const centre = ctx.createRadialGradient(
    width / 2, height / 2, 0,
    width / 2, height / 2, reach * 0.8,
  )
  centre.addColorStop(0, withAlpha(mixColors(palette.warm[0], palette.cool[2], 0.5), 0.22 * balance))
  centre.addColorStop(0.6, withAlpha(palette.cool[0], 0.08 * balance))
  centre.addColorStop(1, withAlpha(palette.cool[0], 0))
  ctx.fillStyle = centre
  ctx.fillRect(0, 0, width, height)

  ctx.restore()
}

/** The glowing seam down the middle, where both halves meet. */
function paintSeam(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  mirror: number,
  pulse: number,
  palette: DualityPalette,
): void {
  const glow = smoothstep(0.25, 0.95, mirror) * (0.75 + 0.25 * pulse)
  if (glow <= 0.01) return

  const x = width / 2
  const colour = mixColors(palette.warm[0], palette.cool[2], 0.5)

  ctx.save()
  ctx.globalCompositeOperation = 'lighter'

  // A wide soft halo first, then the thin bright line of the join itself.
  const haloWidth = width * 0.08
  const halo = ctx.createLinearGradient(x - haloWidth, 0, x + haloWidth, 0)
  halo.addColorStop(0, withAlpha(colour, 0))
  halo.addColorStop(0.5, withAlpha(colour, 0.3 * glow))
  halo.addColorStop(1, withAlpha(colour, 0))
  ctx.fillStyle = halo
  ctx.fillRect(x - haloWidth, 0, haloWidth * 2, height)

  const lineWidth = lerp(1, 3, glow)
  ctx.fillStyle = withAlpha(colour, 0.85 * glow)
  ctx.fillRect(x - lineWidth / 2, 0, lineWidth, height)

  ctx.restore()
}

/**
 * Traces a closed shape whose corners can be anything from dead sharp to fully
 * round. At `roundness` 0 it is a straight-sided polygon; at 1 it becomes a
 * smooth curve through the edges. `bulge` swells alternating corners in and out,
 * which turns the smooth end of that range into a lobed petal.
 */
function traceBlend(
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
