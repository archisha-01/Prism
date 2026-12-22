import { drawPattern } from './drawPattern'
import type { Pattern } from './pattern'

/** Every saved image is this size: square, and big enough to print small. */
const EXPORT_SIZE = 2048

/** The image is drawn on the page's own dark colour, so a saved pattern is never see-through. */
const BACKGROUND = '#09070E'

/**
 * The moment, in seconds, used for a saved image. The pattern keeps turning on
 * screen, so pinning the time is what makes the same settings and seed always
 * save the identical picture.
 */
const EXPORT_TIME = 0

/** How long the browser is given to start the download before its temporary link is released. */
const RELEASE_MS = 1000

/**
 * Draws the pattern onto a throwaway 2048×2048 canvas and hands the browser a PNG
 * to download. It uses the same `drawPattern` the screen uses, so what you save is
 * what you see.
 *
 * The offscreen canvas and the object URL are both released once the download has
 * started, so saving a few patterns in a row does not pile up memory.
 */
export function downloadPatternPng(pattern: Pattern): void {
  const canvas = document.createElement('canvas')
  canvas.width = EXPORT_SIZE
  canvas.height = EXPORT_SIZE
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  drawPattern(ctx, EXPORT_SIZE, EXPORT_SIZE, pattern, pattern.palette, EXPORT_TIME, {
    background: BACKGROUND,
    // The whole square is the frame: the design fills it, centred.
    view: { visibleHeight: EXPORT_SIZE, centerY: EXPORT_SIZE / 2 },
  })

  canvas.toBlob((blob) => {
    // Let go of the big canvas straight away, whether or not an image came out.
    const freeCanvas = () => {
      canvas.width = 0
      canvas.height = 0
    }

    if (!blob) {
      freeCanvas()
      return
    }

    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `prism-pattern-${pattern.settings.seed}.png`
    document.body.appendChild(link)
    link.click()
    link.remove()

    freeCanvas()
    window.setTimeout(() => URL.revokeObjectURL(url), RELEASE_MS)
  }, 'image/png')
}
