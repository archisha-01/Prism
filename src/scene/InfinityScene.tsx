import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import type { SceneDraw } from './frame'
import { drawInfinity, messageOpacity } from './infinity'
import { INFINITY_PALETTE } from './palette'
import './infinity-scene.css'

/** This world's colours, bound to the shared infinity drawing. */
const drawInfinityWorld: SceneDraw = (ctx, frame) =>
  drawInfinity(ctx, frame, INFINITY_PALETTE)

/**
 * World 2, "Infinity". One small hexagonal star repeats inwards into a tunnel
 * that the camera flies through as you scroll, then the whole tunnel is revealed
 * as that same shape repeated, and the closing line fades in.
 */
export function InfinityScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)

  const progress = useSectionProgress(sectionRef)
  const reducedMotion = usePrefersReducedMotion()

  // Written straight to the DOM so scrolling never re-renders React.
  const updateOverlay = useCallback((value: number) => {
    if (messageRef.current) {
      messageRef.current.style.opacity = messageOpacity(value).toFixed(3)
    }
  }, [])

  useSceneCanvas({
    canvasRef,
    progress,
    reducedMotion,
    draw: drawInfinityWorld,
    onFrame: updateOverlay,
  })

  return (
    <section ref={sectionRef} className="infinity" id={SECTION_ID.infinity}>
      <div className="infinity__stage">
        <canvas ref={canvasRef} className="infinity__canvas" aria-hidden="true" />

        <div ref={messageRef} className="infinity__message">
          <p className="infinity__line">The smallest things can contain an entire world.</p>
        </div>

        <div className="infinity__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
