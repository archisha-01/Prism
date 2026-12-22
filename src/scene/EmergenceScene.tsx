import { useCallback, useEffect, useRef } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { useSceneCanvas } from '../hooks/useSceneCanvas'
import { useSectionProgress } from '../hooks/useSectionProgress'
import { SECTION_ID } from '../sections'
import { drawEmergence, messageOpacity } from './emergence'
import { buildEmergenceLayout, type EmergenceLayout } from './emergenceLayout'
import type { SceneDraw } from './frame'
import { EMERGENCE_PALETTE } from './palette'
import './emergence-scene.css'

/** A fresh arrangement seed. One on first load, one on every fresh entry. */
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
 * Each time the scene is entered from fully off-screen it is given a new seed, so
 * the arrangement is always another way to put the pieces together. The seed never
 * changes while the scene is on screen, so scrolling inside it still runs smoothly
 * in both directions.
 */
export function EmergenceScene() {
  const sectionRef = useRef<HTMLElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const messageRef = useRef<HTMLDivElement>(null)

  // The arrangement for the current visit. It lives in a ref so a new seed never
  // re-renders the page; the draw function reads it fresh on every frame.
  const layoutRef = useRef<EmergenceLayout | null>(null)
  if (layoutRef.current === null) {
    layoutRef.current = buildEmergenceLayout(makeSeed())
  }

  const progress = useSectionProgress(sectionRef)
  const reducedMotion = usePrefersReducedMotion()

  // Written straight to the DOM so scrolling never re-renders React.
  const updateOverlay = useCallback((value: number) => {
    if (messageRef.current) {
      messageRef.current.style.opacity = messageOpacity(value).toFixed(3)
    }
  }, [])

  const draw = useCallback<SceneDraw>((ctx, frame) => {
    const layout = layoutRef.current
    if (layout) drawEmergence(ctx, frame, EMERGENCE_PALETTE, layout)
  }, [])

  // A new seed each time the section is entered from fully off-screen, and never
  // while it is on screen. The first frame is already seeded, so arriving here the
  // first time simply shows another arrangement.
  useEffect(() => {
    const section = sectionRef.current
    if (!section) return

    let offScreen = false
    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0]
        if (!entry) return
        if (entry.isIntersecting) {
          if (offScreen) {
            layoutRef.current = buildEmergenceLayout(makeSeed())
            offScreen = false
          }
        } else {
          offScreen = true
        }
      },
      { threshold: 0 },
    )
    observer.observe(section)
    return () => observer.disconnect()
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
          <p className="emergence__line">There is always another way to arrange the pieces.</p>
        </div>

        <div className="emergence__vignette" aria-hidden="true" />
      </div>
    </section>
  )
}
