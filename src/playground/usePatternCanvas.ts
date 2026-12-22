import { useEffect, useRef, type RefObject } from 'react'
import { drawPattern, type PatternView } from './drawPattern'
import type { Pattern } from './pattern'

/** Bigger than 2 does not look better, it just costs battery. */
const MAX_PIXEL_RATIO = 2

type Options = {
  canvasRef: RefObject<HTMLCanvasElement | null>
  /** The control panel along the bottom. Its height is what the pattern makes room for. */
  panelRef: RefObject<HTMLElement | null>
  pattern: Pattern
  reducedMotion: boolean
}

/**
 * The strip of the canvas the main design is framed in: everything above the
 * control panel, with the design's middle at the middle of that strip.
 */
function measureView(canvas: HTMLCanvasElement, panel: HTMLElement | null): PatternView {
  const height = canvas.clientHeight
  const panelHeight = panel ? panel.getBoundingClientRect().height : 0
  const visibleHeight = Math.max(1, height - panelHeight)
  return { visibleHeight, centerY: visibleHeight / 2 }
}

/**
 * Keeps the playground canvas sized to its element and paints the pattern.
 *
 * While it is moving it repaints on every animation frame, handing the drawing the
 * seconds it has been running so the pattern turns slowly. With
 * prefers-reduced-motion it paints once instead and then only when the controls
 * change. Either way it stops painting while the section is scrolled off screen.
 */
export function usePatternCanvas({ canvasRef, panelRef, pattern, reducedMotion }: Options): void {
  // The loop reads the newest pattern through a ref, so changing a control never
  // has to restart the loop and the animation keeps its place.
  const patternRef = useRef(pattern)
  patternRef.current = pattern

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d')
    if (!ctx) return

    let width = 0
    let height = 0
    let view: PatternView = { visibleHeight: 1, centerY: 0 }
    let onScreen = true

    const render = (elapsed: number) => {
      const current = patternRef.current
      drawPattern(ctx, width, height, current, current.palette, elapsed, { view })
    }

    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
      width = canvas.clientWidth
      height = canvas.clientHeight
      canvas.width = Math.max(1, Math.round(width * ratio))
      canvas.height = Math.max(1, Math.round(height * ratio))
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
      view = measureView(canvas, panelRef.current)
      // With no loop running, a resize is one of the few things that should repaint.
      if (reducedMotion) render(0)
    }
    resize()

    const sizeObserver = new ResizeObserver(resize)
    sizeObserver.observe(canvas)
    // The canvas never changes size when the panel opens, closes or rewraps, so the
    // panel is watched as well: it is what decides where the pattern's centre sits.
    if (panelRef.current) sizeObserver.observe(panelRef.current)

    if (reducedMotion) {
      return () => sizeObserver.disconnect()
    }

    const onScreenObserver = new IntersectionObserver(
      (entries) => {
        onScreen = entries[0]?.isIntersecting ?? true
      },
      { threshold: 0 },
    )
    onScreenObserver.observe(canvas)

    let frame = 0
    let elapsed = 0
    let previous = performance.now()

    const loop = (now: number) => {
      const delta = Math.min(0.05, (now - previous) / 1000)
      previous = now
      elapsed += delta
      if (onScreen) render(elapsed)
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(frame)
      sizeObserver.disconnect()
      onScreenObserver.disconnect()
    }
  }, [canvasRef, panelRef, reducedMotion])

  // Reduced motion has no loop at all, so repaint once whenever the pattern changes.
  useEffect(() => {
    if (!reducedMotion) return
    const canvas = canvasRef.current
    const ctx = canvas?.getContext('2d')
    if (!canvas || !ctx) return
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXEL_RATIO)
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
    drawPattern(ctx, canvas.clientWidth, canvas.clientHeight, pattern, pattern.palette, 0, {
      view: measureView(canvas, panelRef.current),
    })
  }, [canvasRef, panelRef, pattern, reducedMotion])
}
