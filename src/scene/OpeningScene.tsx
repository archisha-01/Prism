import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { scrollToElement } from '../hooks/useSmoothScroll'
import { PLAYGROUND_ID, SECTION_ID } from '../sections'
import type { SceneDraw } from './frame'
import { drawKaleidoscope } from './kaleidoscope'
import { smoothstep } from './math'
import { OPENING_PALETTE } from './palette'
import './opening-scene.css'

/** This world's colours, bound to the shared kaleidoscope drawing. */
const drawOpening: SceneDraw = (ctx, frame) => drawKaleidoscope(ctx, frame, OPENING_PALETTE)

/**
 * The opening scene. The section is taller than the screen and its stage is
 * pinned to the viewport while you scroll through it, so the scroll drives the
 * kaleidoscope from a closed shape up to a full bloom.
 */
export function OpeningScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const promoRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)

  const progress = useSectionProgress(sectionRef)
  const reducedMotion = usePrefersReducedMotion()

  // Written straight to the DOM so scrolling never re-renders React.
  const updateOverlay = useCallback((value: number) => {
    // The title and the label under it share one timeline, so the label never
    // sits on top of the blooming kaleidoscope.
    const titleOpacity = (1 - smoothstep(0.14, 0.52, value)).toFixed(3)
    if (copyRef.current) {
      copyRef.current.style.opacity = titleOpacity
    }
    if (promoRef.current) {
      promoRef.current.style.opacity = titleOpacity
    }
    if (hintRef.current) {
      hintRef.current.style.opacity = (1 - smoothstep(0, 0.14, value)).toFixed(3)
    }
  }, [])

  const skipToPlayground = () => {
    const target = document.getElementById(PLAYGROUND_ID)
    if (target) scrollToElement(target, reducedMotion)
  }

  useSceneCanvas({ canvasRef, progress, reducedMotion, draw: drawOpening, onFrame: updateOverlay })

  return (
    <section ref={sectionRef} className="opening" id={SECTION_ID.opening}>
      <div className="opening__stage">
        <canvas ref={canvasRef} className="opening__canvas" aria-hidden="true" />

        <div ref={copyRef} className="opening__copy">
          <h1 className="opening__title">Look closer. Everything repeats.</h1>
          <div ref={promoRef} className="opening__promo">
            <span className="opening__promo-label">FIVE WORLDS. THEN MAKE YOUR OWN.</span>
            <button type="button" className="opening__promo-link" onClick={skipToPlayground}>
              Skip to the playground
            </button>
          </div>
        </div>

        <div ref={hintRef} className="opening__hint">
          <span className="opening__hint-label">scroll</span>
          <span className="opening__hint-line" aria-hidden="true" />
        </div>

        <div className="opening__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
