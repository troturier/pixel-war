import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Meta, Stats } from '../api'
import { formatDate, formatDuration, fromInputValue, timeZoneLabel, toInputValue, type TimeZoneMode } from '../format'
import { useI18n } from '../i18n'
import { PixelPanel } from './PixelPanel'
import { Player } from './player'
import { Timeline } from './Timeline'

interface Props {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
  params: URLSearchParams
  onUser: (user: number) => void
}

const SPEEDS = [1, 10, 30, 60, 300, 600, 1800, 3600]
const MIN_SCALE = 0.1
const MAX_SCALE = 64
const CLICK_TOLERANCE_PX = 4
const WHITE = '#FFFFFF'

function speedLabel(speed: number): string {
  if (speed < 60) return `×${speed}`
  const perSecond = speed < 3600 ? `${speed / 60} min` : `${speed / 3600} h`
  return `×${speed} (${perSecond}/s)`
}

function activeArea(meta: Meta, t: number) {
  return meta.expansions.findLast((e) => e.t <= t) ?? meta.expansions[0]
}

/** Default moment: the hour before white takes over the canvas (the final whiteout). */
function defaultTime(meta: Meta, stats: Stats): number {
  const white = meta.palette.indexOf(WHITE)
  const totals = new Map<number, number>()
  for (const c of stats.colorHours) totals.set(c.t, (totals.get(c.t) ?? 0) + c.placements)
  const whiteout = stats.colorHours.find(
    (c) => c.color === white && c.t > meta.endT / 2 && c.placements / (totals.get(c.t) ?? 1) > 0.5,
  )
  return whiteout ? whiteout.t : meta.endT
}

interface Ui {
  t: number
  playing: boolean
  buffering: boolean
  loading: boolean
  error: string | null
}

export function Timelapse({ meta, stats, tz, params, onUser }: Props) {
  const { t: m } = useI18n()
  const player = useMemo(() => new Player(meta), [meta])
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const viewportRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<HTMLDivElement>(null)
  const view = useRef({ scale: 1, x: 0, y: 0 })
  const scrubbing = useRef<number | undefined>(undefined)

  const [ui, setUi] = useState<Ui>({ t: player.t, playing: false, buffering: false, loading: true, error: null })
  const [speed, setSpeed] = useState(player.speed)
  // `at` is the moment the pixel was selected: its history is shown up to then.
  const [selected, setSelected] = useState<{ x: number; y: number; at: number } | null>(null)
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null)
  const [jump, setJump] = useState('')

  const area = activeArea(meta, ui.t)

  const applyView = useCallback(() => {
    const stage = stageRef.current
    if (!stage) return
    const { scale, x, y } = view.current
    stage.style.transform = `translate(${x}px, ${y}px) scale(${scale})`
    stage.style.setProperty('--scale', String(scale))
  }, [])

  const fit = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const { width, height } = activeArea(meta, player.t)
    const scale = Math.min(viewport.clientWidth / width, viewport.clientHeight / height) * 0.96
    view.current = {
      scale,
      x: (viewport.clientWidth - width * scale) / 2,
      y: (viewport.clientHeight - height * scale) / 2,
    }
    applyView()
  }, [meta, player, applyView])

  const focus = useCallback(
    (px: number, py: number, scale: number) => {
      const viewport = viewportRef.current
      if (!viewport) return
      view.current = {
        scale,
        x: viewport.clientWidth / 2 - (px + 0.5) * scale,
        y: viewport.clientHeight / 2 - (py + 0.5) * scale,
      }
      applyView()
    },
    [applyView],
  )

  const seek = useCallback(
    (t: number) => {
      void player.seek(t)
      setUi((u) => ({ ...u, t: player.t }))
    },
    [player],
  )

  // Position from the route (#/timelapse?t=…&x=…&y=…), or the default moment.
  const query = params.toString()
  useEffect(() => {
    const p = new URLSearchParams(query)
    const t = Number(p.get('t'))
    seek(p.has('t') && Number.isFinite(t) ? t : defaultTime(meta, stats))
    const x = Number(p.get('x'))
    const y = Number(p.get('y'))
    if (p.has('x') && p.has('y') && x >= 0 && y >= 0 && x < meta.size && y < meta.size) {
      setSelected({ x, y, at: player.t })
      focus(x, y, 12)
    } else {
      fit()
    }
  }, [query, meta, stats, player, seek, fit, focus])

  // Render loop: advance playback, paint when needed, refresh the controls ten times a second.
  useEffect(() => {
    const ctx = canvasRef.current?.getContext('2d')
    if (!ctx) return
    let last = performance.now()
    let lastUi = 0
    let frame = 0
    const loop = (now: number) => {
      // Capped so a stalled tab does not jump ahead, but loose enough to keep the speed at low frame rates.
      player.tick(Math.min(now - last, 1000))
      last = now
      if (player.dirty) {
        const { width, height } = activeArea(meta, player.t)
        ctx.putImageData(player.image, 0, 0, 0, 0, width, height)
        player.dirty = false
      }
      if (now - lastUi > 100) {
        lastUi = now
        const { playing, buffering, loading, error } = player
        setUi((u) => ({ t: scrubbing.current === undefined ? player.t : u.t, playing, buffering, loading, error }))
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [player, meta])

  const togglePlay = useCallback(() => {
    if (player.playing) player.playing = false
    else player.play()
  }, [player])

  const step = useCallback((deltaMs: number) => seek(player.t + deltaMs), [player, seek])

  const scrub = (t: number) => {
    // Seeking costs a server round trip: wait for the slider to settle.
    setUi((u) => ({ ...u, t }))
    window.clearTimeout(scrubbing.current)
    scrubbing.current = window.setTimeout(() => {
      scrubbing.current = undefined
      seek(t)
    }, 120)
  }

  // Keyboard shortcuts, except while typing in a form control.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLElement && e.target.closest('input, select, textarea, button, dialog')) return
      if (e.key === ' ') togglePlay()
      else if (e.key === 'ArrowLeft') step(e.shiftKey ? -600_000 : -60_000)
      else if (e.key === 'ArrowRight') step(e.shiftKey ? 600_000 : 60_000)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [togglePlay, step])

  // Zoom around the cursor; the listener must be non-passive to stop page scrolling.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (e: WheelEvent) => {
      e.preventDefault()
      const rect = viewport.getBoundingClientRect()
      const mx = e.clientX - rect.left
      const my = e.clientY - rect.top
      const { scale, x, y } = view.current
      const next = Math.min(MAX_SCALE, Math.max(MIN_SCALE, scale * Math.exp(-e.deltaY * 0.0015)))
      view.current = { scale: next, x: mx - ((mx - x) * next) / scale, y: my - ((my - y) * next) / scale }
      applyView()
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [applyView])

  const drag = useRef<{ startX: number; startY: number; x: number; y: number; moved: boolean } | null>(null)

  const pixelAt = (clientX: number, clientY: number) => {
    const rect = viewportRef.current!.getBoundingClientRect()
    const { scale, x, y } = view.current
    const px = Math.floor((clientX - rect.left - x) / scale)
    const py = Math.floor((clientY - rect.top - y) / scale)
    const { width, height } = activeArea(meta, player.t)
    return px >= 0 && py >= 0 && px < width && py < height ? { x: px, y: py } : null
  }

  const onPointerDown = (e: React.PointerEvent) => {
    // Capturing the pointer would steal the click from the overlay buttons.
    if (e.target instanceof Element && e.target.closest('button')) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drag.current = { startX: e.clientX, startY: e.clientY, x: view.current.x, y: view.current.y, moved: false }
  }

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current
    if (d) {
      const dx = e.clientX - d.startX
      const dy = e.clientY - d.startY
      if (Math.hypot(dx, dy) > CLICK_TOLERANCE_PX) d.moved = true
      if (d.moved) {
        view.current.x = d.x + dx
        view.current.y = d.y + dy
        applyView()
      }
    }
    setHover(pixelAt(e.clientX, e.clientY))
  }

  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current
    drag.current = null
    if (d && !d.moved) {
      const pixel = pixelAt(e.clientX, e.clientY)
      if (pixel) setSelected({ ...pixel, at: player.t })
    }
  }

  const onJump = (e: React.FormEvent) => {
    e.preventDefault()
    const epoch = fromInputValue(jump, tz)
    if (Number.isFinite(epoch)) seek(epoch - meta.t0EpochMs)
    setJump('') // the field follows the playhead again
  }

  const now = meta.t0EpochMs + ui.t
  const hoverColor = hover ? player.colors[hover.x + hover.y * meta.size] : null
  const status = ui.error
    ? m.timelapse.error(ui.error)
    : ui.loading
      ? m.timelapse.loadingCanvas
      : ui.buffering
        ? m.timelapse.buffering
        : ''

  return (
    <div className="timelapse">
      <div className="stage-area">
        <div
          ref={viewportRef}
          className="viewport"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          onPointerLeave={() => setHover(null)}
        >
          <div ref={stageRef} className="stage" style={{ width: area.width, height: area.height }}>
            <canvas ref={canvasRef} width={meta.size} height={meta.size} aria-label={m.timelapse.canvas} role="img" />
            {selected && <div className="marker" style={{ left: selected.x, top: selected.y }} />}
          </div>
          <div className="overlay top-left">
            <time dateTime={new Date(now).toISOString()} className="clock">
              {formatDate(now, tz, 'full')} <span className="muted">{timeZoneLabel(tz)}</span>
            </time>
            <span className="muted">
              T+{formatDuration(ui.t)} · {area.width}×{area.height}
            </span>
            {status && (
              <span className="status" role="status">
                {status}
              </span>
            )}
          </div>
          <div className="overlay bottom-left mono" aria-live="off">
            {hover ? (
              <>
                {hover.x}, {hover.y}
                {hoverColor !== null && (
                  <span className="swatch" style={{ background: meta.palette[hoverColor] }} aria-hidden="true" />
                )}
              </>
            ) : (
              m.timelapse.hint
            )}
          </div>
          <button type="button" className="overlay top-right" onClick={fit}>
            {m.timelapse.fit}
          </button>
        </div>
        {selected && (
          <PixelPanel
            key={`${selected.x},${selected.y},${selected.at}`}
            meta={meta}
            tz={tz}
            x={selected.x}
            y={selected.y}
            t={ui.t}
            selectedAt={selected.at}
            currentColor={player.colors[selected.x + selected.y * meta.size]}
            onSeek={seek}
            onUser={onUser}
            onClose={() => setSelected(null)}
          />
        )}
      </div>

      <div className="controls">
        <Timeline meta={meta} stats={stats} tz={tz} t={ui.t} onScrub={scrub} />
        <div className="buttons">
          <div className="group" role="group" aria-label={m.timelapse.playback}>
            <button type="button" onClick={() => seek(0)} title={m.timelapse.start}>⏮</button>
            <button type="button" onClick={() => step(-600_000)} title={m.timelapse.back10}>−10 min</button>
            <button type="button" onClick={() => step(-60_000)} title={m.timelapse.back1}>−1 min</button>
            <button type="button" className="primary play" onClick={togglePlay} title={m.timelapse.playPause}>
              {ui.playing ? m.timelapse.pause : m.timelapse.play}
            </button>
            <button type="button" onClick={() => step(60_000)} title={m.timelapse.forward1}>+1 min</button>
            <button type="button" onClick={() => step(600_000)} title={m.timelapse.forward10}>+10 min</button>
            <button type="button" onClick={() => seek(meta.endT + 1)} title={m.timelapse.end}>⏭</button>
          </div>
          <label>
            {m.timelapse.speed}
            <select
              value={speed}
              onChange={(e) => {
                const value = Number(e.target.value)
                setSpeed(value)
                player.setSpeed(value)
              }}
            >
              {SPEEDS.map((s) => (
                <option key={s} value={s}>
                  {speedLabel(s)}
                </option>
              ))}
            </select>
          </label>
          <form className="jump" onSubmit={onJump}>
            <label>
              {m.timelapse.jumpTo}
              <input
                type="datetime-local"
                step={1}
                value={jump || toInputValue(now, tz)}
                min={toInputValue(meta.t0EpochMs, tz)}
                max={toInputValue(meta.t0EpochMs + meta.endT, tz)}
                onChange={(e) => setJump(e.target.value)}
              />
            </label>
            <button type="submit">{m.timelapse.go}</button>
          </form>
        </div>
      </div>
    </div>
  )
}
