/**
 * One small, dependency-free switch for phone performance.
 *
 * A phone gets a lower ceiling on canvas resolution and draws fewer pieces; a
 * laptop is never touched. Everything lives at module level and is read fresh on
 * every animation frame, so stepping the quality down never re-renders React and
 * never rebuilds a canvas.
 *
 * Quality only ever goes down, and only on a phone. It is never raised again in
 * the same visit, so the page can never start flickering between two settings.
 */

/** The most pixels per CSS pixel a laptop may use. */
const LAPTOP_PIXEL_RATIO = 2
/** What a phone starts at, and what it drops to if it is still struggling. */
const PHONE_PIXEL_RATIO = 1.5
const LOW_PIXEL_RATIO = 1

/** How many pieces a phone draws, as a share of the full count. */
const PHONE_DETAIL = 0.6
const LOW_DETAIL = 0.4

/** A device counts as a phone when it has a coarse pointer or a narrow screen. */
function detectPhone(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    window.matchMedia('(max-width: 719px)').matches
  )
}

const phone = detectPhone()

/** 0 = full, 1 = low pixel density, 2 = low pixel density and fewer pieces. */
let tier = 0

const listeners = new Set<() => void>()

/** True when the mobile performance mode is in force. */
export function isPhone(): boolean {
  return phone
}

/** The highest pixels-per-CSS-pixel any canvas may use right now. */
export function maxPixelRatio(): number {
  if (!phone) return LAPTOP_PIXEL_RATIO
  return tier >= 1 ? LOW_PIXEL_RATIO : PHONE_PIXEL_RATIO
}

/** The share of a scene's full piece count to draw right now. */
export function pieceDetail(): number {
  if (!phone) return 1
  return tier >= 2 ? LOW_DETAIL : PHONE_DETAIL
}

/** Runs `listener` whenever the quality steps down, so a canvas can resize once. */
export function onQualityChange(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function stepDown(): void {
  if (tier >= 2) return
  tier += 1
  listeners.forEach((listener) => listener())
}

/* ------------------------------------------------------------------ */
/* The safety net. Only phones run it, so a laptop is left exactly as is. */
/* ------------------------------------------------------------------ */

/** Slower than this is a frame we would rather not have. */
const SLOW_FRAME_MS = 26
/** How many frames we keep an eye on, and how many of them must be slow. */
const WINDOW = 45
const SLOW_SHARE = 0.6
/** Frames only count just after a scroll: that is when the heavy work happens. */
const SCROLL_GRACE_MS = 400

let scrollUntil = 0

function markScrolling(): void {
  scrollUntil = performance.now() + SCROLL_GRACE_MS
}

/**
 * Watches frame times and steps the quality down once if the page is struggling.
 * Pixel density is lowered first, then the piece count. Returns a function that
 * stops watching. On a laptop it does nothing at all.
 */
export function watchFrameBudget(): () => void {
  if (!phone) return () => {}

  window.addEventListener('scroll', markScrolling, { passive: true })

  const samples: number[] = []
  let cursor = 0
  let previous = performance.now()
  let frame = 0

  const tick = (now: number) => {
    const milliseconds = now - previous
    previous = now

    if (tier < 2 && now < scrollUntil) {
      if (samples.length < WINDOW) {
        samples.push(milliseconds)
      } else {
        samples[cursor] = milliseconds
        cursor = (cursor + 1) % WINDOW

        let slow = 0
        for (const value of samples) if (value > SLOW_FRAME_MS) slow += 1
        if (slow >= WINDOW * SLOW_SHARE) {
          samples.length = 0
          cursor = 0
          stepDown()
        }
      }
    }

    frame = requestAnimationFrame(tick)
  }
  frame = requestAnimationFrame(tick)

  return () => {
    cancelAnimationFrame(frame)
    window.removeEventListener('scroll', markScrolling)
  }
}
