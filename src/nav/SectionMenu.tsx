import { useEffect, useRef, useState } from 'react'
import { scrollToElement } from '../hooks/useSmoothScroll'
import { smoothstep } from '../scene/math'
import { LAST_SECTION_INDEX, SECTION_ID, SECTIONS } from '../sections'
import './section-menu.css'

/** Below this width the menu is dots only, and steps aside for the playground. */
const SMALL_SCREEN = '(max-width: 719px)'

/** How much of the opening has to pass before the menu fades in. */
const BLOOM_START = 0.14

/**
 * The slim dot menu on the right edge: one dot per section, the current one lit.
 *
 * It reads the scroll itself and writes the fade and the highlight straight to the
 * DOM, so following the scroll never re-renders the page. The lit dot does go
 * through React state, but only when the current section actually changes.
 */
export function SectionMenu() {
  const navRef = useRef<HTMLElement>(null)
  const [active, setActive] = useState(0)
  const activeRef = useRef(0)

  useEffect(() => {
    // The tops are measured once and then only re-measured on resize: a section's
    // distance from the top of the page does not change as you scroll.
    let tops: number[] = []
    let openingSpan = 1
    let dirty = true
    let frame = 0

    const small = window.matchMedia(SMALL_SCREEN)

    const measureLayout = () => {
      tops = SECTIONS.map((entry) => {
        const element = document.getElementById(entry.id)
        return element ? element.getBoundingClientRect().top + window.scrollY : Number.POSITIVE_INFINITY
      })
      const opening = document.getElementById(SECTION_ID.opening)
      openingSpan = opening ? Math.max(1, opening.offsetHeight - window.innerHeight) : 1
      dirty = false
    }

    const update = () => {
      frame = 0
      if (dirty) measureLayout()

      const scrollY = window.scrollY
      const viewport = window.innerHeight

      // The current section is the last one whose top has passed the middle of the
      // screen. With sticky stages that reads correctly all the way down.
      let index = 0
      for (let i = 0; i < tops.length; i += 1) {
        if (tops[i] <= scrollY + viewport * 0.5) index = i
      }
      if (index !== activeRef.current) {
        activeRef.current = index
        setActive(index)
      }

      // Wait for the opening to start blooming, so the very first screen stays clean.
      let bloom = 1
      const openingTop = tops[0]
      if (Number.isFinite(openingTop)) {
        bloom = smoothstep(0, BLOOM_START, (scrollY - openingTop) / openingSpan)
      }

      // On a phone the menu steps aside while the playground is up, so it never sits
      // over the playground's own controls.
      const hidden = small.matches && index === LAST_SECTION_INDEX
      const opacity = hidden ? 0 : bloom

      const nav = navRef.current
      if (nav) {
        nav.style.opacity = opacity.toFixed(3)
        // Fully invisible means fully out of the way: no stray taps in the corner.
        nav.style.visibility = opacity > 0.02 ? 'visible' : 'hidden'
      }
    }

    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(update)
    }

    const reschedule = () => {
      dirty = true
      schedule()
    }

    schedule()
    window.addEventListener('scroll', schedule, { passive: true })
    window.addEventListener('resize', reschedule)
    small.addEventListener('change', reschedule)

    return () => {
      if (frame) cancelAnimationFrame(frame)
      window.removeEventListener('scroll', schedule)
      window.removeEventListener('resize', reschedule)
      small.removeEventListener('change', reschedule)
    }
  }, [])

  const go = (id: string) => {
    const element = document.getElementById(id)
    if (element) scrollToElement(element, window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  }

  return (
    <nav ref={navRef} className="section-menu" aria-label="Sections of PRISM">
      {SECTIONS.map((entry, index) => (
        <button
          key={entry.id}
          type="button"
          className="section-menu__item"
          aria-current={index === active ? 'true' : undefined}
          onClick={() => go(entry.id)}
        >
          <span className="section-menu__label">{entry.label}</span>
          <span className="section-menu__dot" aria-hidden="true" />
        </button>
      ))}
    </nav>
  )
}
