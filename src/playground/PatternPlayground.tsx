import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { usePrefersReducedMotion } from '../hooks/usePrefersReducedMotion'
import { scrollToElement } from '../hooks/useSmoothScroll'
import { PLAYGROUND_ID } from '../sections'
import { PLAYGROUND_PALETTES, type Universe } from '../scene/palette'
import { downloadPatternPng } from './exportPng'
import { buildPattern, LIMITS, MAX_SEED, type PlaygroundSettings } from './pattern'
import { buildShareUrl, readSharedState, toQuery } from './urlState'
import { usePatternCanvas } from './usePatternCanvas'
import './playground-scene.css'

/** The four colour universes, in the order they are offered. */
const UNIVERSES: { id: Universe; label: string }[] = [
  { id: 'cosmic', label: 'Cosmic' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'acid', label: 'Acid' },
  { id: 'mono', label: 'Monochrome' },
]

/** How long the "Link copied" note stays on screen, in milliseconds. */
const STATUS_MS = 2200

/** How long the controls rest before the address bar is quietly rewritten. */
const SYNC_MS = 300

/**
 * How often each universe comes up when the visitor asks for a variation.
 * Monochrome is the quiet one, so it lands far less often than the colourful three.
 */
const SHUFFLE_WEIGHT: Record<Universe, number> = {
  cosmic: 1,
  sunset: 1,
  acid: 1,
  mono: 0.35,
}

/**
 * Picks the universe for the next variation: always a different one from the one
 * on screen, and rarely Monochrome, so most variations come out colourful.
 */
function pickUniverse(current: Universe): Universe {
  const others = UNIVERSES.filter((entry) => entry.id !== current)
  const total = others.reduce((sum, entry) => sum + SHUFFLE_WEIGHT[entry.id], 0)

  let roll = Math.random() * total
  for (const entry of others) {
    roll -= SHUFFLE_WEIGHT[entry.id]
    if (roll <= 0) return entry.id
  }
  // Only reached if the roll lands exactly on the end; the last one is as good as any.
  return others[others.length - 1].id
}

/**
 * Copies text to the clipboard, falling back to the old select-and-copy trick for
 * browsers that refuse the newer API. Returns whether a copy actually happened.
 */
async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text)
      return true
    }
  } catch {
    // Fall through: an offscreen field plus execCommand usually still works.
  }

  try {
    const field = document.createElement('textarea')
    field.value = text
    field.setAttribute('readonly', '')
    field.style.position = 'fixed'
    field.style.opacity = '0'
    document.body.appendChild(field)
    field.select()
    const done = document.execCommand('copy')
    field.remove()
    return done
  } catch {
    return false
  }
}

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
 *
 * The pattern can leave the page two ways: saved as a PNG, or copied as a link
 * that rebuilds it. Both come from the same settings and seed shown on screen.
 */
export function PatternPlayground() {
  // Read the link once, before the first paint, so a shared pattern opens as it
  // was made instead of flashing the default first.
  const [initial] = useState(() => readSharedState(window.location.search))
  const [settings, setSettings] = useState<PlaygroundSettings>(initial.settings)
  const [open, setOpen] = useState(true)
  const [status, setStatus] = useState('')
  // False until the visitor changes something, so a plain visit never rewrites its URL.
  const [touched, setTouched] = useState(false)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const sectionRef = useRef<HTMLElement>(null)
  const reducedMotion = usePrefersReducedMotion()
  const reducedMotionRef = useRef(reducedMotion)
  reducedMotionRef.current = reducedMotion
  const uid = useId()

  const pattern = useMemo(() => buildPattern(settings), [settings])
  usePatternCanvas({ canvasRef, panelRef, pattern, reducedMotion })

  // Opening a shared link: travel down to the pattern, or jump straight there if
  // the visitor prefers reduced motion. Asked for a frame later so the smooth
  // scroller has been created and can carry it.
  useEffect(() => {
    if (!initial.shared) return
    const section = sectionRef.current
    if (!section) return
    const frame = requestAnimationFrame(() => scrollToElement(section, reducedMotionRef.current))
    return () => cancelAnimationFrame(frame)
  }, [initial.shared])

  // Keep the address bar in step with the controls, a beat after they stop moving,
  // so the link on screen is always shareable. Nothing is written until the visitor
  // has actually changed something, so a plain visit keeps its clean URL.
  // replaceState adds no history entry, so the back button is left alone.
  useEffect(() => {
    if (!touched) return
    const query = toQuery(pattern.settings)
    const timer = window.setTimeout(() => {
      const next = `${window.location.pathname}?${query}`
      if (`${window.location.pathname}${window.location.search}` !== next) {
        window.history.replaceState(null, '', next)
      }
    }, SYNC_MS)
    return () => window.clearTimeout(timer)
  }, [touched, pattern.settings])

  // The "Link copied" note clears itself after a couple of seconds.
  useEffect(() => {
    if (!status) return
    const timer = window.setTimeout(() => setStatus(''), STATUS_MS)
    return () => window.clearTimeout(timer)
  }, [status])

  // Every change to the pattern goes through here, so it also counts as the visitor
  // touching the controls and turns on the address-bar sync.
  const updateSettings = (change: (current: PlaygroundSettings) => PlaygroundSettings) => {
    setTouched(true)
    setSettings(change)
  }

  const setNumber = (key: 'symmetry' | 'rotation' | 'complexity') => (value: number) => {
    updateSettings((current) => ({ ...current, [key]: value }))
  }

  // A new variation means a new seed and a new colour universe, so it never looks
  // like the one before it. The sliders are left exactly where they are.
  const shuffle = () => {
    updateSettings((current) => ({
      ...current,
      seed: Math.floor(Math.random() * MAX_SEED) + 1,
      universe: pickUniverse(current.universe),
    }))
  }

  const download = () => {
    downloadPatternPng(pattern)
  }

  const share = async () => {
    // Copying is a deliberate act too, so from here the address bar stays in step.
    setTouched(true)
    const url = buildShareUrl(pattern.settings, window.location.origin, window.location.pathname)
    const done = await copyToClipboard(url)
    setStatus(done ? 'Link copied' : 'Could not copy the link')
  }

  const universe = pattern.settings.universe
  const universeLabel = UNIVERSES.find((entry) => entry.id === universe)?.label ?? 'Cosmic'
  const headingId = `${uid}-heading`
  const controlsId = `${uid}-controls`
  const symmetryId = `${uid}-symmetry`
  const rotationId = `${uid}-rotation`
  const complexityId = `${uid}-complexity`

  return (
    <section className="playground" id={PLAYGROUND_ID} aria-labelledby={headingId} ref={sectionRef}>
      <canvas
        ref={canvasRef}
        className="playground__canvas"
        role="img"
        aria-label={`A kaleidoscope pattern with ${pattern.segments} segments and ${pattern.rings} layers, in the ${universeLabel} colours.`}
      />
      <div className="playground__vignette" aria-hidden="true" />

      <div className="playground__panel" data-lenis-prevent ref={panelRef}>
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
                    onChange={() => updateSettings((current) => ({ ...current, universe: entry.id }))}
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

          <div className="playground__actions">
            <button type="button" className="playground__action" onClick={shuffle}>
              Generate another variation
            </button>
            <button type="button" className="playground__action" onClick={download}>
              Download image
            </button>
            <button type="button" className="playground__action" onClick={share}>
              Copy link
            </button>
            <p className="playground__status" role="status" aria-live="polite">
              {status}
            </p>
          </div>
        </div>
      </div>
    </section>
  )
}
