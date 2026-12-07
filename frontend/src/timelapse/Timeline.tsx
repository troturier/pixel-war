import { useMemo } from 'react'
import type { Meta, Stats } from '../api'
import { formatDate, type TimeZoneMode } from '../format'
import { useI18n } from '../i18n'

interface Props {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
  t: number
  onScrub: (t: number) => void
}

const STEP_MS = 1000

/** Native range slider over the event, drawn on top of an activity sparkline. */
export function Timeline({ meta, stats, tz, t, onScrub }: Props) {
  const { t: m, lang } = useI18n()
  const end = meta.endT + 1

  const area = useMemo(() => {
    const max = Math.max(...stats.activity.map((a) => a.placements))
    const points = stats.activity.map(
      (a) => `${((a.t / end) * 1000).toFixed(1)},${(100 - (a.placements / max) * 100).toFixed(1)}`,
    )
    return `M0,100 L${points.join(' L')} L1000,100 Z`
  }, [stats, end])

  const days = useMemo(() => {
    // One tick per midnight in the chosen zone (whole hours only, enough for real time zones).
    const ticks: { t: number; label: string }[] = []
    const firstHour = Math.ceil(meta.t0EpochMs / 3_600_000) * 3_600_000
    for (let epoch = firstHour; epoch < meta.t0EpochMs + end; epoch += 3_600_000) {
      if (formatDate(epoch, tz, 'time') === '00:00') {
        ticks.push({ t: epoch - meta.t0EpochMs, label: formatDate(epoch, tz, 'day') })
      }
    }
    return ticks
    // lang: the labels are formatted in the active locale.
  }, [meta, tz, end, lang])

  return (
    <div className="timeline">
      <svg className="sparkline" viewBox="0 0 1000 100" preserveAspectRatio="none" aria-hidden="true">
        <path d={area} />
        {meta.expansions.slice(1).map((e) => (
          <line key={e.t} x1={(e.t / end) * 1000} x2={(e.t / end) * 1000} y1="0" y2="100" className="expansion" />
        ))}
      </svg>
      <input
        type="range"
        min={0}
        max={end}
        step={STEP_MS}
        value={t}
        onChange={(e) => onScrub(Number(e.target.value))}
        aria-label={m.timelapse.position}
        aria-valuetext={formatDate(meta.t0EpochMs + t, tz, 'full')}
        style={{ '--progress': `${(t / end) * 100}%` } as React.CSSProperties}
      />
      <div className="ticks" aria-hidden="true">
        {days.map((d) => (
          <span key={d.t} style={{ left: `${(d.t / end) * 100}%` }}>
            {d.label}
          </span>
        ))}
      </div>
    </div>
  )
}
