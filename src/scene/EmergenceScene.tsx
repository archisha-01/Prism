import { useCallback, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import { drawEmergence, messageOpacity } from './emergence'
import { buildEmergenceLayout, type EmergenceLayout } from './emergenceLayout'
import type { SceneDraw } from './frame'
import { EMERGENCE_PALETTE } from './palette'
import './emergence-scene.css'

/**
 * Where a pass through the scene starts and ends. A new arrangement is chosen only
 * at these two ends, where the pattern is scattered (near the start) or all but
 * dissolved (near the end), so the change is never visible.
 */
const START_EDGE = 0.03
const END_EDGE = 0.97

/** The middle of the pass: you have to have been here for the two ends to count. */
const MIDDLE_LOW = 0.15
const MIDDLE_HIGH = 0.85

/** Which of the three bands of a pass we are in. */
type Band = 'start' | 'middle' | 'end'

/** A fresh arrangement seed. One on first load, one at each end of a completed pass. */
function makeSeed(): number {
  return Math.floor(Math.random() * 0xffffffff) >>> 0
}

/**
 * World 5, "Emergence". A dark screen with small echoes of every earlier world
 * drifting in: a Chaos shard, an Infinity hexagon, a Duality petal and a Becoming
 * leaf. As you scroll they swirl inward and settle into a twelve-wedge kaleidoscope
 * that mixes all four, shine at their brightest around the 70% mark with a warm
 * golden core and flowing rays, then dissolve into soft light and fade to near-black.
 *
 * Every full pass through the scene gets a new arrangement. A pass counts when the
 * visitor has been in the middle of the scene and then comes back to its start or
 * reaches its end; that is where the seed is re-rolled. The seed never changes in
 * the middle of a pass, so scrolling inside the scene still reverses cleanly.
 */
export function EmergenceScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)

  // The arrangement for the current pass. It lives in a ref so a new seed never
  // re-renders the page; the draw function reads it fresh on every frame.
  const layoutRef = useRef<EmergenceLayout | null>(null)
  if (layoutRef.current === null) {
    layoutRef.current = buildEmergenceLayout(makeSeed())
  }

  // Pass tracking. `band` is the last band we saw and `mid` records whether we have
  // been through the middle of the scene since the last new arrangement.
  const bandRef = useRef<Band | null>(null)
  const midRef = useRef(false)

  const progress = useSectionProgress(sectionRef)
  const reducedMotion = usePrefersReducedMotion()

  // Written straight to the DOM so scrolling never re-renders React. It also keeps
  // an eye on the scroll progress to decide when a pass has finished.
  const updateOverlay = useCallback((value: number) => {
    if (messageRef.current) {
      messageRef.current.style.opacity = messageOpacity(value).toFixed(3)
    }

    if (value >= MIDDLE_LOW && value <= MIDDLE_HIGH) midRef.current = true

    const band: Band = value <= START_EDGE ? 'start' : value >= END_EDGE ? 'end' : 'middle'
    const previous = bandRef.current
    if (band === previous) return

    // The very first sample only records where we are; the load-time seed already
    // gives the first pass a fresh arrangement, whether it is entered from the
    // start or from the end.
    bandRef.current = band
    if (previous === null) return

    // A completed pass just reached one of its ends: pick the arrangement for the
    // next pass, while the pattern is scattered or dissolved and the change is
    // invisible. The middle never triggers a change.
    if ((band === 'start' || band === 'end') && midRef.current) {
      midRef.current = false
      layoutRef.current = buildEmergenceLayout(makeSeed())
    }
  }, [])

  const draw = useCallback<SceneDraw>((ctx, frame) => {
    const layout = layoutRef.current
    if (layout) drawEmergence(ctx, frame, EMERGENCE_PALETTE, layout)
  }, [])

  useSceneCanvas({
    canvasRef,
    progress,
    reducedMotion,
    draw,
    onFrame: updateOverlay,
  })

  return (
    <section ref={sectionRef} className="emergence" id={SECTION_ID.emergence}>
      <div className="emergence__stage">
        <canvas ref={canvasRef} className="emergence__canvas" aria-hidden="true" />

        <div ref={messageRef} className="emergence__message">
          <div className="emergence__pool" aria-hidden="true" />
          <p className="emergence__line">There is always another way to arrange the pieces.</p>
        </div>

        <div className="emergence__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
