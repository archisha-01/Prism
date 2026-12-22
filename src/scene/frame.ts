/** Everything a scene needs to paint one frame. Shared by every canvas scene. */
export type SceneFrame = {
  /** Canvas size in CSS pixels. */
  width: number
  height: number
  /** How far the scene's own scroll track has been scrolled, 0..1. */
  progress: number
  /** Seconds the scene has been on screen. Stays 0 for reduced motion. */
  time: number
  /** Sine wave in -1..1 that drives the slow pulse. Stays 0 for reduced motion. */
  pulse: number
  /** Share of the scene's pieces to draw: 1 on a laptop, less on a phone. */
  detail: number
}

/** A function that paints one frame of a scene. */
export type SceneDraw = (ctx: CanvasRenderingContext2D, frame: SceneFrame) => void
