import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { drawEmergence, messageOpacity } from './emergence'
import type { SceneDraw } from './frame'
import { EMERGENCE_PALETTE } from './palette'
import './emergence-scene.css'

/** This world's colours, bound to the shared emergence drawing. */
const drawEmergenceWorld: SceneDraw = (ctx, frame) =>
  drawEmergence(ctx, frame, EMERGENCE_PALETTE)

/**
 * World 5, "Emergence". A dark screen with small echoes of every earlier world
 * drifting in: a Chaos shard, an Infinity hexagon, a Duality petal and a Becoming
 * leaf. As you scroll they swirl inward and settle into a twelve-wedge kaleidoscope
 * that mixes all four, shine at their brightest around the 70% mark with a warm
 * golden core and flowing rays, then dissolve into soft light and fade to near-black.
 */
export function EmergenceScene() {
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
    draw: drawEmergenceWorld,
    onFrame: updateOverlay,
  })

  return (
    <section ref={sectionRef} className="emergence">
      <div className="emergence__stage">
        <canvas ref={canvasRef} className="emergence__canvas" aria-hidden="true" />

        <div ref={messageRef} className="emergence__message">
          <p className="emergence__line">There is always another way to arrange the pieces.</p>
        </div>

        <div className="emergence__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
