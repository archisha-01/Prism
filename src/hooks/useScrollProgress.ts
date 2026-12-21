import { useEffect, useRef } from 'react'

/**
 * Turns the page scroll into a 0..1 value.
 * It lives in a ref (not state) so scrolling never re-renders React.
 */
export function useScrollProgress(): { current: number } {
  const progress = useRef(0)

  useEffect(() => {
    let queued = false

    const measure = () => {
      queued = false
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      progress.current =
        scrollable > 0 ? Math.min(1, Math.max(0, window.scrollY / scrollable)) : 0
    }

    const schedule = () => {
      if (queued) return
      queued = true
      requestAnimationFrame(measure)
    }

    measure()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', schedule)
    return () => {
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', schedule)
    }
  }, [])

  return progress
}
