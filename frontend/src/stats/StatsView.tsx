import type { Meta, Stats } from '../api'
import { fmt, formatDate, formatDuration, type TimeZoneMode } from '../format'
import { useI18n } from '../i18n'
import { href } from '../route'
import { ActiveSpan, ActivityCharts, ColorShare, ColorTotals, UserHistogram } from './Charts'
import { Heatmap } from './Heatmap'
import { Leaderboards } from './Leaderboards'

interface Props {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
  onUser: (user: number) => void
}

function Kpi({ label, value, detail }: { label: string; value: string; detail?: React.ReactNode }) {
  return (
    <div className="kpi">
      <dt>{label}</dt>
      <dd>
        <span className="value">{value}</span>
        {detail && <span className="detail">{detail}</span>}
      </dd>
    </div>
  )
}

export function StatsView({ meta, stats, tz, onUser }: Props) {
  const { t } = useI18n()
  const s = stats.summary
  const topColor = [...stats.colors].sort((a, b) => b.placements - a.placements)[0]
  const at = (time: number) => formatDate(meta.t0EpochMs + time, tz, 'short')
  const hot = stats.hotPixels[0]

  return (
    <div className="stats">
      <section className="card" aria-labelledby="kpi-title">
        <h2 id="kpi-title">{t.stats.figuresTitle}</h2>
        <dl className="kpis">
          <Kpi label={t.common.placements} value={fmt.int(s.placements)} detail={t.stats.placementsDetail(s.modRectangles)} />
          <Kpi label={t.common.users} value={fmt.int(s.users)} />
          <Kpi label={t.stats.duration} value={formatDuration(s.durationMs)} detail={`${at(0)} → ${at(s.durationMs)}`} />
          <Kpi
            label={t.stats.perUser}
            value={t.stats.perUserValue(fmt.dec(s.meanPerUser))}
            detail={t.stats.perUserDetail(fmt.int(s.medianPerUser), fmt.int(s.maxPerUser))}
          />
          <Kpi
            label={t.stats.singlePixel}
            value={fmt.pct(s.singlePixelUsers / s.users)}
            detail={t.stats.singlePixelDetail(fmt.int(s.singlePixelUsers))}
          />
          <Kpi
            label={t.stats.peak}
            value={t.stats.peakValue(fmt.int(s.peakMinute.placements))}
            detail={t.stats.peakDetail(at(s.peakMinute.t), fmt.int(s.peakMinute.users))}
          />
          <Kpi
            label={t.stats.untouched}
            value={fmt.int(s.canvasPixels - s.pixelsTouched)}
            detail={t.stats.untouchedDetail(fmt.int(s.canvasPixels), fmt.pct(1 - s.pixelsTouched / s.canvasPixels))}
          />
          <Kpi
            label={t.stats.hottest}
            value={`${hot.x}, ${hot.y}`}
            detail={
              <>
                {t.stats.hottestDetail(fmt.int(hot.changes))}
                <a href={href('timelapse', { x: hot.x, y: hot.y })}>{t.stats.see}</a>
              </>
            }
          />
          <Kpi
            label={t.stats.topColor}
            value={meta.palette[topColor.color]}
            detail={
              <>
                <span className="swatch" style={{ background: meta.palette[topColor.color] }} aria-hidden="true" />
                {t.stats.topColorDetail(fmt.pct(topColor.placements / s.placements))}
              </>
            }
          />
        </dl>
      </section>

      <section className="card" aria-labelledby="activity-title">
        <h2 id="activity-title">{t.stats.activityTitle}</h2>
        <ActivityCharts meta={meta} stats={stats} tz={tz} />
      </section>

      <section className="card" aria-labelledby="colors-title">
        <h2 id="colors-title">{t.stats.colorsTitle}</h2>
        <div className="two-columns">
          <ColorTotals meta={meta} stats={stats} tz={tz} />
          <ColorShare meta={meta} stats={stats} tz={tz} />
        </div>
      </section>

      <section className="card" aria-labelledby="users-title">
        <h2 id="users-title">{t.stats.usersTitle}</h2>
        <div className="two-columns">
          <UserHistogram stats={stats} />
          <ActiveSpan stats={stats} />
        </div>
      </section>

      <section className="card" aria-labelledby="heatmap-title">
        <h2 id="heatmap-title">{t.stats.heatmapTitle}</h2>
        <Heatmap meta={meta} />
      </section>

      <Leaderboards meta={meta} tz={tz} onUser={onUser} />
    </div>
  )
}
