import { useCallback, useRef } from 'react'
import { useKaleidoscopeCanvas } from '../hooks/useKaleidoscopeCanvas'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useScrollProgress } from '../hooks/useScrollProgress'
import { smoothstep } from './math'
import './opening-scene.css'

/**
 * The opening scene. The page is taller than the screen, the canvas sits fixed
 * behind it, and scrolling drives the kaleidoscope from closed shape to bloom.
 */
export function OpeningScene() {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const copyRef = useRef<HTMLDivElement>(null)
  const hintRef = useRef<HTMLDivElement>(null)

  const progress = useScrollProgress()
  const reducedMotion = usePrefersReducedMotion()

  // Written straight to the DOM so scrolling never re-renders React.
  const updateOverlay = useCallback((value: number) => {
    if (copyRef.current) {
      copyRef.current.style.opacity = (1 - smoothstep(0.14, 0.52, value)).toFixed(3)
    }
    if (hintRef.current) {
      hintRef.current.style.opacity = (1 - smoothstep(0, 0.14, value)).toFixed(3)
    }
  }, [])

  useKaleidoscopeCanvas({ canvasRef, progress, reducedMotion, onFrame: updateOverlay })

  return (
    <section className="opening">
      <canvas ref={canvasRef} className="opening__canvas" aria-hidden="true" />

      <div ref={copyRef} className="opening__copy">
        <h1 className="opening__title">Look closer. Everything repeats.</h1>
      </div>

      <div ref={hintRef} className="opening__hint">
        <span className="opening__hint-label">scroll</span>
        <span className="opening__hint-line" aria-hidden="true" />
      </div>
    </section>
  )
}
