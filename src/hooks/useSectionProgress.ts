import { useEffect, useRef, type RefObject } from 'react'

/**
 * Turns how far one section has been scrolled through into a 0..1 value.
 * 0 = the top of the section is at the top of the screen.
 * 1 = the bottom of the section is at the bottom of the screen.
 * It lives in a ref (not state) so scrolling never re-renders React.
 */
export function useSectionProgress(ref: RefObject<HTMLElement | null>): { current: number } {
  const progress = useRef(0)

  useEffect(() => {
    let queued = false
    let dirty = true
    let top = 0
    let span = 1

    const update = () => {
      queued = false
      const element = ref.current
      if (element && dirty) {
        // The section's own box only moves when the layout changes, so we read
        // it on request instead of on every single scroll.
        top = element.getBoundingClientRect().top + window.scrollY
        span = Math.max(1, element.offsetHeight - window.innerHeight)
        dirty = false
      }

      const value = (window.scrollY - top) / span
      progress.current = value < 0 ? 0 : value > 1 ? 1 : value
    }

    const schedule = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(update)
    }

    const reschedule = () => {
      dirty = true
      schedule()
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', reschedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', reschedule)
    }
  }, [ref])

  return progress
}
