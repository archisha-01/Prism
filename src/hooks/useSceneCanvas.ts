import { useEffect, type RefObject } from 'react'
import type { SceneDraw } from '../scene/frame'
import { clamp01 } from '../scene/math'

/** Bigger than 2 does not look better, it just costs battery. */
const MAX_PIXEL_RATIO = 2
/** Seconds for one full in-and-out of the idle pulse. */
const PULSE_PERIOD = 3.2
/** How long the drawing takes to close most of the gap to the real scroll. */
const CATCH_UP_SECONDS = 0.2
/** The most the smoothed scroll may travel in a second, so a hard flick cannot rush a scene. */
const MAX_PROGRESS_PER_SECOND = 1.2

/**
 * Moves `current` towards `target` like a soft spring. The step is measured in
 * seconds, so it feels the same on 60Hz and 120Hz screens, and it is speed
 * limited, so even a huge flick cannot make a scene jump.
 */
function easeTowards(current: number, target: number, delta: number): number {
  const gap = target - current
  // The exact share of the gap to close in this frame for our catch-up time.
  const share = 1 - Math.exp(-delta / CATCH_UP_SECONDS)
  const limit = MAX_PROGRESS_PER_SECOND * delta
  const step = Math.max(-limit, Math.min(limit, gap * share))
  return clamp01(current + step)
}

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  progress: { current: number }
  reducedMotion: boolean
  /** The scene's own draw function. Must be stable (a module function or useCallback). */
  draw: SceneDraw
  /** Called every frame with the smoothed progress, for the text overlay. */
  onFrame?: (progress: number) => void
}

/**
 * Keeps a canvas sized to its element and repaints it on every animation frame,
 * handing each frame to the scene's `draw` function. Scenes that are scrolled
 * off screen are left alone, so only the one you can see costs any work.
 */
export function useSceneCanvas({
  canvasRef,
  progress,
  reducedMotion,
  draw,
  onFrame,
}: Options): void {
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let onScreen = true

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize()

    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(canvas)

    const onScreenObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0 },
    )
    onScreenObserver.observe(canvas)

    let frame = 0
    let elapsed = 0
    let eased = clamp01(progress.current)
    let previous = performance.now()

    const render = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000)
      previous = now

      const target = clamp01(progress.current)
      if (reducedMotion) {
        // Reduced motion: follow the scroll exactly, no idle animation at all.
        eased = target
      } else {
        // The whole scene is driven by this one smoothed value, so the shapes
        // and the text fades always move together.
        eased = easeTowards(eased, target, delta)
        elapsed += delta
      }

      const pulse = reducedMotion ? 0 : Math.sin((elapsed / PULSE_PERIOD) * Math.PI * 2)
      if (onScreen) {
        draw(ctx, { width, height, progress: eased, time: elapsed, pulse })
      }
      onFrame?.(eased)

      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(frame)
      sizeObserver.disconnect()
      onScreenObserver.disconnect()
    }
  }, [canvasRef, progress, reducedMotion, draw, onFrame])
}
