import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import { drawChaos, messageOpacity } from './chaos'
import type { SceneDraw } from './frame'
import { CHAOS_PALETTE } from './palette'
import './chaos-scene.css'

/** This world's colours, bound to the shared chaos drawing. */
const drawChaosWorld: SceneDraw = (ctx, frame) => drawChaos(ctx, frame, CHAOS_PALETTE)

/**
 * World 1, "Chaos". Broken neon shards drift across the screen and snap into a
 * symmetrical kaleidoscope as you scroll. Once they are together, the closing
 * line fades in.
 */
export function ChaosScene() {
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

  useSceneCanvas({ canvasRef, progress, reducedMotion, draw: drawChaosWorld, onFrame: updateOverlay })

  return (
    <section ref={sectionRef} className="chaos" id={SECTION_ID.chaos}>
      <div className="chaos__stage">
        <canvas ref={canvasRef} className="chaos__canvas" aria-hidden="true" />

        <div ref={messageRef} className="chaos__message">
          <p className="chaos__line">
            Sometimes things have to fall apart to finally make something beautiful.
          </p>
        </div>

        <div className="chaos__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
