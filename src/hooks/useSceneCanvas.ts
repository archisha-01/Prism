import { useEffect, type RefObject } from 'react'
import { maxPixelRatio, onQualityChange, pieceDetail } from '../perf/quality'
import type { SceneDraw } from '../scene/frame'
import { clamp01 } from '../scene/math'

/** Seconds for one full in-and-out of the idle pulse. */
const PULSE_PERIOD = 3.2

/**
 * Showing or hiding a phone's browser toolbar only nudges the height by about
 * this much. Rebuilding the canvas for a nudge like that would throw away its
 * bitmap in the middle of a scroll, so small height-only changes are ignored and
 * the browser simply stretches the picture it already has.
 */
const TOOLBAR_SLACK = 120

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  progress: { current: number }
  reducedMotion: boolean
  /** The scene's own draw function. Must be stable (a module function or useCallback). */
  draw: SceneDraw
  /** Called every frame with the current progress, for the text overlay. */
  onFrame?: (progress: number) => void
}

/**
 * Keeps a canvas sized to its element and repaints it on every animation frame,
 * handing each frame to the scene's `draw` function. Scenes that are scrolled
 * off screen are left alone, so only the one you can see costs any work.
 *
 * The progress used here is read fresh from the scroll on every frame. The page
 * scroll is already smoothed by `useSmoothScroll`, so there is a single smooth
 * layer for the whole page: no value is stored between frames, which also means a
 * scene that comes back into view can never start from a stale one.
 *
 * On a phone the pixel density is capped lower and the scene is asked for fewer
 * pieces. If the automatic safety net steps the quality down, the canvas is
 * rebuilt once at the new density.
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
    let ratio = 0
    let onScreen = true

    const resize = (force = false) => {
      const nextRatio = maxPixelRatio()
      const nextWidth = canvas.clientWidth
      const nextHeight = canvas.clientHeight

      if (
        !force &&
        nextWidth === width &&
        Math.abs(nextHeight - height) <= TOOLBAR_SLACK &&
        nextRatio === ratio
      ) {
        return
      }

      width = nextWidth
      height = nextHeight
      ratio = nextRatio
      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    }
    resize(true)

    const sizeObserver = new ResizeObserver(() => resize())
    sizeObserver.observe(canvas)

    const onScreenObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0 },
    )
    onScreenObserver.observe(canvas)

    // Stepping the quality down changes the pixel density, so rebuild the canvas once.
    const stopWatchingQuality = onQualityChange(() => resize(true))

    let frame = 0
    let elapsed = 0
    let previous = performance.now()

    const render = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000)
      previous = now

      // The real scroll, which the page-level smoothing has already made gentle.
      const value = clamp01(progress.current)
      if (!reducedMotion) {
        elapsed += delta
      }

      const pulse = reducedMotion ? 0 : Math.sin((elapsed / PULSE_PERIOD) * Math.PI * 2)
      if (onScreen) {
        draw(ctx, { width, height, progress: value, time: elapsed, pulse, detail: pieceDetail() })
      }
      onFrame?.(value)

      frame = requestAnimationFrame(render)
    }
    frame = requestAnimationFrame(render)

    return () => {
      cancelAnimationFrame(frame)
      sizeObserver.disconnect()
      onScreenObserver.disconnect()
      stopWatchingQuality()
    }
  }, [canvasRef, progress, reducedMotion, draw, onFrame])
}
