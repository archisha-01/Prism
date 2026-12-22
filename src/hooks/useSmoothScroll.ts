import { useEffect } from 'react'
import Lenis from 'lenis'

/** Seconds the page takes to settle after one flick. Gentler and slower than native. */
const DURATION = 1.1
/** Below 1, one wheel notch moves the page a lot less, so a flick cannot skip a world. */
const WHEEL_MULTIPLIER = 0.5

/** The live smooth scroller, so other parts of the page can ask it to travel somewhere. */
let activeLenis: Lenis | null = null

/**
 * Scrolls to an element with the same gentle motion the rest of the page uses.
 * With `immediate` it lands there at once, which is what reduced motion wants.
 *
 * Before the scroller exists (and whenever reduced motion keeps it switched off)
 * this falls back to the browser's own scrolling, so it also works on the very
 * first frame after a shared link opens.
 */
export function scrollToElement(element: HTMLElement, immediate: boolean): void {
  if (activeLenis) {
    activeLenis.scrollTo(element, { immediate })
    return
  }
  const top = element.getBoundingClientRect().top + window.scrollY
  window.scrollTo({ top, behavior: immediate ? 'auto' : 'smooth' })
}

/**
 * Settles quickly then eases into place, so the whole page (and the sticky stages
 * that carry the worlds past each other) glides instead of jumping.
 */
const easing = (time: number) => Math.min(1, 1.001 - Math.pow(2, -10 * time))

/**
 * Gives the whole page one smooth, speed-limited scroll, so moving from one world
 * to the next glides at the same gentle speed as scrolling inside a world. It rides
 * on top of native window scrolling, so `position: sticky` keeps working.
 *
 * With prefers-reduced-motion we never create it at all, so scrolling stays exactly
 * as the browser does it. Touch is left untouched, so mobile scrolling stays natural.
 */
export function useSmoothScroll(reducedMotion: boolean): void {
  useEffect(() => {
    if (reducedMotion) return

    const lenis = new Lenis({
      duration: DURATION,
      easing,
      wheelMultiplier: WHEEL_MULTIPLIER,
      smoothWheel: true,
      syncTouch: false,
      // Cap a single wheel event, so one hard flick can never ask the page to
      // travel more than about one screen at once.
      virtualScroll: (data) => {
        if (data.event.type.includes('wheel')) {
          const limit = window.innerHeight
          if (Math.abs(data.deltaY) > limit) {
            data.deltaY = Math.sign(data.deltaY) * limit
          }
        }
        return true
      },
    })
    activeLenis = lenis

    let frame = 0
    const tick = (time: number) => {
      lenis.raf(time)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(frame)
      // Only clear the shared handle if it is still ours, which also keeps the
      // double-mount in development from pointing at a destroyed scroller.
      if (activeLenis === lenis) activeLenis = null
      lenis.destroy()
    }
  }, [reducedMotion])
}
