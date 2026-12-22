import { useId, useMemo, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { PLAYGROUND_PALETTES, type Universe } from '../scene/palette'
import { buildPattern, DEFAULT_SETTINGS, LIMITS, type PlaygroundSettings } from './pattern'
import { usePatternCanvas } from './usePatternCanvas'
import './playground-scene.css'

/** The four colour universes, in the order they are offered. */
const UNIVERSES: { id: Universe; label: string }[] = [
  { id: 'cosmic', label: 'Cosmic' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'acid', label: 'Acid' },
  { id: 'mono', label: 'Monochrome' },
]

type SliderProps = {
  id: string
  label: string
  min: number
  max: number
  value: number
  readout: string
  onChange: (value: number) => void
}

/** One labelled range control: a real input, so it works with keyboard and a screen reader. */
function Slider({ id, label, min, max, value, readout, onChange }: SliderProps) {
  return (
    <div className="playground__control">
      <div className="playground__control-head">
        <label className="playground__label" htmlFor={id}>
          {label}
        </label>
        <output className="playground__readout" htmlFor={id}>
          {readout}
        </output>
      </div>
      <input
        className="playground__range"
        id={id}
        type="range"
        min={min}
        max={max}
        step={1}
        value={value}
        onChange={(event) => onChange(Number(event.target.value))}
      />
    </div>
  )
}

/**
 * The Pattern Playground. Where the scroll story ends, the visitor makes their own
 * kaleidoscope: a full-screen pattern that turns slowly, driven by four controls
 * and a seed. It is a normal full-screen section, not a scroll-driven scene.
 */
export function PatternPlayground() {
  const [settings, setSettings] = useState<PlaygroundSettings>(DEFAULT_SETTINGS)
  const [open, setOpen] = useState(true)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const uid = useId()

  const pattern = useMemo(() => buildPattern(settings), [settings])
  usePatternCanvas({ canvasRef, pattern, reducedMotion })

  const setNumber = (key: 'symmetry' | 'rotation' | 'complexity') => (value: number) => {
    setSettings((current) => ({ ...current, [key]: value }))
  }

  const shuffle = () => {
    setSettings((current) => ({ ...current, seed: Math.floor(Math.random() * 0xffffff) + 1 }))
  }

  const universe = pattern.settings.universe
  const universeLabel = UNIVERSES.find((entry) => entry.id === universe)?.label ?? 'Cosmic'
  const headingId = `${uid}-heading`
  const controlsId = `${uid}-controls`
  const symmetryId = `${uid}-symmetry`
  const rotationId = `${uid}-rotation`
  const complexityId = `${uid}-complexity`

  return (
    <section className="playground" aria-labelledby={headingId}>
      <canvas
        ref={canvasRef}
        className="playground__canvas"
        role="img"
        aria-label={`A kaleidoscope pattern with ${pattern.segments} segments and ${pattern.rings} layers, in the ${universeLabel} colours.`}
      />
      <div className="playground__vignette" aria-hidden="true" />

      <div className="playground__panel" data-lenis-prevent>
        <div className="playground__head">
          <div className="playground__intro">
            <h2 className="playground__eyebrow" id={headingId}>
              Make your own
            </h2>
            <p className="playground__lede">Change the pieces. Keep what feels like you.</p>
          </div>
          <button
            type="button"
            className="playground__toggle"
            aria-expanded={open}
            aria-controls={controlsId}
            onClick={() => setOpen((value) => !value)}
          >
            {open ? 'Hide controls' : 'Show controls'}
          </button>
        </div>

        <div
          className={`playground__controls${open ? '' : ' is-collapsed'}`}
          id={controlsId}
        >
          <div className="playground__sliders">
            <Slider
              id={symmetryId}
              label="Symmetry"
              min={LIMITS.symmetry.min}
              max={LIMITS.symmetry.max}
              value={settings.symmetry}
              readout={`${settings.symmetry} segments`}
              onChange={setNumber('symmetry')}
            />
            <Slider
              id={rotationId}
              label="Rotation"
              min={LIMITS.rotation.min}
              max={LIMITS.rotation.max}
              value={settings.rotation}
              readout={`${settings.rotation}°`}
              onChange={setNumber('rotation')}
            />
            <Slider
              id={complexityId}
              label="Complexity"
              min={LIMITS.complexity.min}
              max={LIMITS.complexity.max}
              value={settings.complexity}
              readout={`${pattern.rings} layers`}
              onChange={setNumber('complexity')}
            />
          </div>

          <fieldset className="playground__field">
            <legend className="playground__label">Colour universe</legend>
            <div className="playground__universes">
              {UNIVERSES.map((entry) => (
                <label
                  key={entry.id}
                  className="playground__universe"
                  data-selected={entry.id === universe}
                >
                  <input
                    className="playground__radio"
                    type="radio"
                    name={`${uid}-universe`}
                    value={entry.id}
                    checked={entry.id === universe}
                    onChange={() => setSettings((current) => ({ ...current, universe: entry.id }))}
                  />
                  <span
                    className="playground__swatch"
                    aria-hidden="true"
                    style={{ backgroundImage: `linear-gradient(90deg, ${PLAYGROUND_PALETTES[entry.id].join(', ')})` }}
                  />
                  <span className="playground__universe-label">{entry.label}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <button type="button" className="playground__shuffle" onClick={shuffle}>
            Generate another variation
          </button>
        </div>
      </div>
    </section>
  )
}
