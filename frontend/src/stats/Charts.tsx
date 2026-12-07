import { useMemo } from 'react'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import type { Meta, Stats } from '../api'
import { fmt, formatDate, type TimeZoneMode } from '../format'

// Charts follow the theme tokens defined in index.css.
const SERIES = 'var(--series-1)'
const GRID = 'var(--grid)'
const AXIS = { stroke: 'var(--text-muted)', fontSize: 12, tickLine: false } as const
const TOOLTIP = {
  contentStyle: { background: 'var(--surface-2)', border: '1px solid var(--border)', borderRadius: 6 },
  labelStyle: { color: 'var(--text)' },
  itemStyle: { color: 'var(--text)' },
}

interface ChartProps {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
}

function useTimeAxis(meta: Meta, tz: TimeZoneMode) {
  return {
    tick: (t: number) => formatDate(meta.t0EpochMs + t, tz, 'short'),
    label: (t: number) => formatDate(meta.t0EpochMs + t, tz, 'full'),
  }
}

const ACTIVITY_SERIES = [
  { key: 'placements', title: 'Placements par tranche de 5 min', name: 'Placements' },
  { key: 'users', title: 'Utilisateurs actifs par tranche de 5 min', name: 'Utilisateurs actifs' },
  { key: 'newUsers', title: 'Nouveaux utilisateurs par tranche de 5 min', name: 'Nouveaux utilisateurs' },
] as const

/** Three small multiples on a shared time axis rather than one chart with several scales. */
export function ActivityCharts({ meta, stats, tz }: ChartProps) {
  const axis = useTimeAxis(meta, tz)
  return (
    <div className="multiples">
      {ACTIVITY_SERIES.map((s) => (
        <figure key={s.key}>
          <figcaption>{s.title}</figcaption>
          <ResponsiveContainer width="100%" height={170}>
            <AreaChart data={stats.activity} syncId="activity" margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
              <CartesianGrid stroke={GRID} vertical={false} />
              <XAxis dataKey="t" type="number" domain={[0, meta.endT]} tickFormatter={axis.tick} {...AXIS} minTickGap={40} />
              <YAxis tickFormatter={fmt.compact} width={48} {...AXIS} />
              <Tooltip {...TOOLTIP} labelFormatter={(t) => axis.label(Number(t))} formatter={(v) => [fmt.int(Number(v)), s.name]} />
              {meta.expansions.slice(1).map((e) => (
                <ReferenceLine key={e.t} x={e.t} stroke="var(--text-muted)" strokeDasharray="4 4" />
              ))}
              <Area dataKey={s.key} type="monotone" stroke={SERIES} strokeWidth={2} fill={SERIES} fillOpacity={0.18} isAnimationActive={false} />
            </AreaChart>
          </ResponsiveContainer>
        </figure>
      ))}
      <p className="muted small">Les pointillés marquent les deux agrandissements du canvas.</p>
    </div>
  )
}

/** Total placements per color: each bar wears the palette color it measures. */
export function ColorTotals({ meta, stats }: ChartProps) {
  const data = useMemo(
    () => [...stats.colors].sort((a, b) => b.placements - a.placements).map((c) => ({ ...c, hex: meta.palette[c.color] })),
    [meta, stats],
  )
  return (
    <figure>
      <figcaption>Placements par couleur</figcaption>
      <ResponsiveContainer width="100%" height={data.length * 18 + 40}>
        <BarChart data={data} layout="vertical" margin={{ top: 0, right: 24, bottom: 0, left: 8 }} barCategoryGap={2}>
          <CartesianGrid stroke={GRID} horizontal={false} />
          <XAxis type="number" tickFormatter={fmt.compact} {...AXIS} />
          <YAxis type="category" dataKey="hex" width={72} {...AXIS} interval={0} fontFamily="var(--mono)" fontSize={11} />
          <Tooltip
            {...TOOLTIP}
            cursor={{ fill: 'var(--hover)' }}
            formatter={(v, _n, item) => [
              `${fmt.int(Number(v))} placements · ${fmt.int(item.payload.users)} utilisateurs`,
              item.payload.hex,
            ]}
          />
          <Bar dataKey="placements" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            {data.map((d) => (
              <Cell key={d.color} fill={d.hex} stroke="var(--border-strong)" strokeWidth={1} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </figure>
  )
}

/** Share of each color per hour (100 % stacked). */
export function ColorShare({ meta, stats, tz }: ChartProps) {
  const axis = useTimeAxis(meta, tz)
  const data = useMemo(() => {
    const rows = new Map<number, Record<string, number>>()
    for (const c of stats.colorHours) {
      const row = rows.get(c.t) ?? { t: c.t, total: 0 }
      row[`c${c.color}`] = c.placements
      row.total += c.placements
      rows.set(c.t, row)
    }
    return [...rows.values()].map((row) => {
      const out: Record<string, number> = { t: row.t }
      meta.palette.forEach((_, i) => (out[`c${i}`] = (row[`c${i}`] ?? 0) / row.total))
      return out
    })
  }, [meta, stats])

  return (
    <figure>
      <figcaption>Part de chaque couleur, heure par heure</figcaption>
      <ResponsiveContainer width="100%" height={300}>
        <AreaChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <XAxis dataKey="t" type="number" domain={[0, meta.endT]} tickFormatter={axis.tick} {...AXIS} minTickGap={40} />
          <YAxis tickFormatter={(v) => fmt.pct(Number(v))} domain={[0, 1]} width={48} {...AXIS} />
          <Tooltip
            content={({ active, payload, label }) => {
              if (!active || !payload?.length) return null
              // Only the main colors: 32 rows would make the tooltip unreadable.
              const top = [...payload].sort((a, b) => Number(b.value) - Number(a.value)).slice(0, 8)
              return (
                <div className="chart-tooltip">
                  <p>{axis.label(Number(label))}</p>
                  {top.map((item) => {
                    const hex = meta.palette[Number(String(item.dataKey).slice(1))]
                    return (
                      <p key={hex}>
                        <span className="swatch" style={{ background: hex }} aria-hidden="true" />
                        <span className="mono">{hex}</span> {fmt.pct(Number(item.value))}
                      </p>
                    )
                  })}
                </div>
              )
            }}
          />
          {meta.palette.map((hex, i) => (
            <Area
              key={hex}
              dataKey={`c${i}`}
              stackId="share"
              type="step"
              stroke="none"
              fill={hex}
              fillOpacity={1}
              isAnimationActive={false}
            />
          ))}
        </AreaChart>
      </ResponsiveContainer>
    </figure>
  )
}

export function UserHistogram({ stats }: Pick<ChartProps, 'stats'>) {
  return (
    <figure>
      <figcaption>Utilisateurs selon leur nombre de placements</figcaption>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={stats.userHistogram} margin={{ top: 8, right: 16, bottom: 0, left: 8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="bucket" {...AXIS} interval={0} />
          <YAxis tickFormatter={fmt.compact} width={48} {...AXIS} />
          <Tooltip
            {...TOOLTIP}
            cursor={{ fill: 'var(--hover)' }}
            labelFormatter={(b) => `${b} placement(s)`}
            formatter={(v) => [fmt.int(Number(v)), 'Utilisateurs']}
          />
          <Bar dataKey="users" fill={SERIES} radius={[4, 4, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  )
}

export function ActiveSpan({ stats }: Pick<ChartProps, 'stats'>) {
  return (
    <figure>
      <figcaption>Durée entre le premier et le dernier pixel d'un utilisateur</figcaption>
      <ResponsiveContainer width="100%" height={240}>
        <BarChart data={stats.activeSpanHours} margin={{ top: 8, right: 16, bottom: 0, left: 8 }} barCategoryGap={1}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="hours" {...AXIS} tickFormatter={(h) => `${h} h`} minTickGap={24} />
          <YAxis tickFormatter={fmt.compact} width={48} {...AXIS} />
          <Tooltip
            {...TOOLTIP}
            cursor={{ fill: 'var(--hover)' }}
            labelFormatter={(h) => `Entre ${h} h et ${Number(h) + 1} h`}
            formatter={(v) => [fmt.int(Number(v)), 'Utilisateurs']}
          />
          <Bar dataKey="users" fill={SERIES} radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    </figure>
  )
}
