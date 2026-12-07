import type { Meta, Stats } from '../api'
import { fmt, formatDate, formatDuration, type TimeZoneMode } from '../format'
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
  const s = stats.summary
  const topColor = [...stats.colors].sort((a, b) => b.placements - a.placements)[0]
  const at = (t: number) => formatDate(meta.t0EpochMs + t, tz, 'short')
  const hot = stats.hotPixels[0]

  return (
    <div className="stats">
      <section className="card" aria-labelledby="kpi-title">
        <h2 id="kpi-title">L'événement en chiffres</h2>
        <dl className="kpis">
          <Kpi label="Placements" value={fmt.int(s.placements)} detail={`dont ${s.modRectangles} rectangles de modération`} />
          <Kpi label="Utilisateurs" value={fmt.int(s.users)} />
          <Kpi label="Durée" value={formatDuration(s.durationMs)} detail={`${at(0)} → ${at(s.durationMs)}`} />
          <Kpi
            label="Placements par utilisateur"
            value={`${fmt.dec(s.meanPerUser)} en moyenne`}
            detail={`médiane ${fmt.int(s.medianPerUser)} · maximum ${fmt.int(s.maxPerUser)}`}
          />
          <Kpi
            label="Un seul pixel posé"
            value={fmt.pct(s.singlePixelUsers / s.users)}
            detail={`${fmt.int(s.singlePixelUsers)} utilisateurs`}
          />
          <Kpi
            label="Pic d'activité (1 min)"
            value={`${fmt.int(s.peakMinute.placements)} placements`}
            detail={`${at(s.peakMinute.t)}, ${fmt.int(s.peakMinute.users)} utilisateurs`}
          />
          <Kpi
            label="Pixels jamais modifiés"
            value={fmt.int(s.canvasPixels - s.pixelsTouched)}
            detail={`sur ${fmt.int(s.canvasPixels)} (${fmt.pct(1 - s.pixelsTouched / s.canvasPixels)})`}
          />
          <Kpi
            label="Pixel le plus disputé"
            value={`${hot.x}, ${hot.y}`}
            detail={
              <>
                {fmt.int(hot.changes)} modifications · <a href={href('timelapse', { x: hot.x, y: hot.y })}>voir</a>
              </>
            }
          />
          <Kpi
            label="Couleur la plus posée"
            value={meta.palette[topColor.color]}
            detail={
              <>
                <span className="swatch" style={{ background: meta.palette[topColor.color] }} aria-hidden="true" />
                {fmt.pct(topColor.placements / s.placements)} des placements
              </>
            }
          />
        </dl>
      </section>

      <section className="card" aria-labelledby="activity-title">
        <h2 id="activity-title">Activité dans le temps</h2>
        <ActivityCharts meta={meta} stats={stats} tz={tz} />
      </section>

      <section className="card" aria-labelledby="colors-title">
        <h2 id="colors-title">Couleurs</h2>
        <div className="two-columns">
          <ColorTotals meta={meta} stats={stats} tz={tz} />
          <ColorShare meta={meta} stats={stats} tz={tz} />
        </div>
      </section>

      <section className="card" aria-labelledby="users-title">
        <h2 id="users-title">Utilisateurs</h2>
        <div className="two-columns">
          <UserHistogram stats={stats} />
          <ActiveSpan stats={stats} />
        </div>
      </section>

      <section className="card" aria-labelledby="heatmap-title">
        <h2 id="heatmap-title">Zones les plus disputées</h2>
        <Heatmap meta={meta} />
      </section>

      <Leaderboards meta={meta} tz={tz} onUser={onUser} />
    </div>
  )
}
