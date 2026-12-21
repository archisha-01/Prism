/** The four PRISM colours. Every pixel of the opening scene comes from these. */
export const PRISM_COLORS = ['#7117B8', '#FF4EAD', '#37E5E5', '#D7FF68'] as const

/** Turns "#7117B8" + 0.4 into "rgba(113, 23, 184, 0.4)". */
export function withAlpha(hex: string, alpha: number): string {
  const value = hex.replace('#', '')
  const red = parseInt(value.slice(0, 2), 16)
  const green = parseInt(value.slice(2, 4), 16)
  const blue = parseInt(value.slice(4, 6), 16)
  const safeAlpha = alpha < 0 ? 0 : alpha > 1 ? 1 : alpha
  return `rgba(${red}, ${green}, ${blue}, ${safeAlpha})`
}
