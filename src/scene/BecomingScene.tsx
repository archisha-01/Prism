import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import { drawBecoming, messageOpacity } from './becoming'
import type { SceneDraw } from './frame'
import { BECOMING_PALETTE } from './palette'
import './becoming-scene.css'

/** This world's colours, bound to the shared becoming drawing. */
const drawBecomingWorld: SceneDraw = (ctx, frame) =>
  drawBecoming(ctx, frame, BECOMING_PALETTE)

/**
 * World 4, "Becoming". A crisp, symmetrical geometric kaleidoscope that slowly
 * turns into something organic: the straight edges bend and sprout into flowing
 * petals, leaves and butterfly wings, and the cold green-blue warms towards gold
 * and rose. The original geometry stays visible as a faint bright skeleton inside
 * the new form, then pulses at the very end, while the closing line fades in.
 */
export function BecomingScene() {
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
    draw: drawBecomingWorld,
    onFrame: updateOverlay,
  })

  return (
    <section ref={sectionRef} className="becoming" id={SECTION_ID.becoming}>
      <div className="becoming__stage">
        <canvas ref={canvasRef} className="becoming__canvas" aria-hidden="true" />

        <div ref={messageRef} className="becoming__message">
          <p className="becoming__line">Change doesn't mean you lose everything you were.</p>
        </div>

        <div className="becoming__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
