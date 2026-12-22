import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import { drawDuality, messageOpacity } from './duality'
import type { SceneDraw } from './frame'
import { DUALITY_PALETTE } from './palette'
import './duality-scene.css'

/** This world's colours, bound to the shared duality drawing. */
const drawDualityWorld: SceneDraw = (ctx, frame) =>
  drawDuality(ctx, frame, DUALITY_PALETTE)

/**
 * World 3, "Duality". The screen is split down the middle: a warm, organic left
 * half and a cool, rigid right half. As you scroll they mirror each other, their
 * colours cross the divide, and they settle into one symmetrical kaleidoscope
 * joined by a glowing seam, while the closing line fades in.
 */
export function DualityScene() {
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
    draw: drawDualityWorld,
    onFrame: updateOverlay,
  })

  return (
    <section ref={sectionRef} className="duality" id={SECTION_ID.duality}>
      <div className="duality__stage">
        <canvas ref={canvasRef} className="duality__canvas" aria-hidden="true" />

        <div ref={messageRef} className="duality__message">
          <p className="duality__line">Opposites don't always cancel each other out.</p>
        </div>

        <div className="duality__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
