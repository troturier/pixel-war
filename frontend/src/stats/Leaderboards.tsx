import { useEffect, useMemo, useState } from 'react'
import { api, type ColorRow, type Meta, type PixelRow, type UserRow } from '../api'
import { Swatch, UserButton } from '../components/Swatch'
import { fmt, formatDate, formatDuration, fromInputValue, toInputValue, type TimeZoneMode } from '../format'
import { useI18n, type Messages } from '../i18n'
import { href } from '../route'

type Board = 'users' | 'pixels' | 'colors'

interface Props {
  meta: Meta
  tz: TimeZoneMode
  onUser: (user: number) => void
}

interface Range {
  from: number
  to: number
}

const LIMITS = [25, 50, 100, 250]

/** Whole event, then one preset per calendar day of the chosen time zone. */
function presets(meta: Meta, tz: TimeZoneMode, t: Messages): { label: string; range: Range }[] {
  const end = meta.endT + 1
  const list = [{ label: t.boards.wholeEvent, range: { from: 0, to: end } }]
  let dayStart = 0
  let day = formatDate(meta.t0EpochMs, tz, 'day')
  for (let t = 3_600_000 - (meta.t0EpochMs % 3_600_000); t < end; t += 3_600_000) {
    const label = formatDate(meta.t0EpochMs + t, tz, 'day')
    if (label !== day) {
      list.push({ label: day, range: { from: dayStart, to: t } })
      dayStart = t
      day = label
    }
  }
  list.push({ label: day, range: { from: dayStart, to: end } })
  return list
}

export function Leaderboards({ meta, tz, onUser }: Props) {
  const { t } = useI18n()
  const options = useMemo(() => presets(meta, tz, t), [meta, tz, t])
  const [board, setBoard] = useState<Board>('users')
  const [range, setRange] = useState<Range>(options[0].range)
  const [limit, setLimit] = useState(50)
  const [draft, setDraft] = useState({ from: '', to: '' })
  // Rows are tagged with their board: on a board switch, the previous rows must not
  // reach the new table during the render that precedes the new request.
  const [data, setData] = useState<{ board: Board; rows: UserRow[] | PixelRow[] | ColorRow[] } | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const abort = new AbortController()
    setData(null)
    setError(null)
    const request =
      board === 'users'
        ? api.users(range.from, range.to, limit, abort.signal)
        : board === 'pixels'
          ? api.pixels(range.from, range.to, limit, abort.signal)
          : api.colors(range.from, range.to, abort.signal)
    request.then((rows) => setData({ board, rows })).catch((e) => !abort.signal.aborted && setError(String(e)))
    return () => abort.abort()
  }, [board, range, limit])

  const rows = data?.board === board ? data.rows : null
  const at = (t: number) => formatDate(meta.t0EpochMs + t, tz, 'short')
  const inputValue = (t: number) => toInputValue(meta.t0EpochMs + t, tz)

  const applyCustom = (e: React.FormEvent) => {
    e.preventDefault()
    const from = fromInputValue(draft.from || inputValue(range.from), tz) - meta.t0EpochMs
    const to = fromInputValue(draft.to || inputValue(range.to), tz) - meta.t0EpochMs
    if (Number.isFinite(from) && Number.isFinite(to) && to > from) selectRange({ from: Math.max(0, from), to })
  }

  const selectRange = (r: Range) => {
    setRange(r)
    setDraft({ from: '', to: '' }) // the inputs show the applied range again
  }

  const isPreset = (r: Range) => r.from === range.from && r.to === range.to

  return (
    <section className="card leaderboards" aria-labelledby="leaderboards-title">
      <h2 id="leaderboards-title">{t.boards.title}</h2>

      <div className="filters">
        <div className="group" role="group" aria-label={t.boards.board}>
          {(
            [
              ['users', t.boards.users],
              ['pixels', t.boards.pixels],
              ['colors', t.boards.colors],
            ] as const
          ).map(([key, label]) => (
            <button key={key} type="button" aria-pressed={board === key} onClick={() => setBoard(key)}>
              {label}
            </button>
          ))}
        </div>
        {board !== 'colors' && (
          <label>
            {t.boards.rows}
            <select value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
              {LIMITS.map((l) => (
                <option key={l}>{l}</option>
              ))}
            </select>
          </label>
        )}
      </div>

      <div className="filters">
        <div className="group" role="group" aria-label={t.boards.period}>
          {options.map((o) => (
            <button key={o.label} type="button" aria-pressed={isPreset(o.range)} onClick={() => selectRange(o.range)}>
              {o.label}
            </button>
          ))}
        </div>
        <form className="custom-range" onSubmit={applyCustom}>
          <label>
            {t.boards.from}
            <input
              type="datetime-local"
              step={1}
              value={draft.from || inputValue(range.from)}
              onChange={(e) => setDraft((d) => ({ ...d, from: e.target.value }))}
            />
          </label>
          <label>
            {t.boards.to}
            <input
              type="datetime-local"
              step={1}
              value={draft.to || inputValue(range.to)}
              onChange={(e) => setDraft((d) => ({ ...d, to: e.target.value }))}
            />
          </label>
          <button type="submit">{t.boards.apply}</button>
        </form>
      </div>
      <p className="muted small">
        {at(range.from)} → {at(range.to)} ({formatDuration(range.to - range.from)})
      </p>

      {error && <p className="error">{error}</p>}
      {!rows && !error && <p className="loading">{t.boards.computing}</p>}
      {rows && (
        <div className="table-wrapper" tabIndex={0} role="region" aria-labelledby="leaderboards-title">
          {board === 'users' && <UsersTable rows={rows as UserRow[]} meta={meta} at={at} onUser={onUser} />}
          {board === 'pixels' && <PixelsTable rows={rows as PixelRow[]} meta={meta} range={range} />}
          {board === 'colors' && <ColorsTable rows={rows as ColorRow[]} meta={meta} />}
        </div>
      )}
    </section>
  )
}

function UsersTable({ rows, meta, at, onUser }: { rows: UserRow[]; meta: Meta; at: (t: number) => string; onUser: (u: number) => void }) {
  const { t } = useI18n()
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.common.rank}</th>
          <th scope="col">{t.boards.user}</th>
          <th scope="col" className="num">{t.common.placements}</th>
          <th scope="col" className="num">{t.boards.distinctPixels}</th>
          <th scope="col">{t.boards.favoriteColor}</th>
          <th scope="col">{t.boards.first}</th>
          <th scope="col">{t.boards.last}</th>
          <th scope="col" className="num">{t.boards.eventTotal}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.user}>
            <td className="num">{i + 1}</td>
            <th scope="row">
              <UserButton user={r.user} hash={r.hash} onUser={onUser} />
            </th>
            <td className="num">{fmt.int(r.placements)}</td>
            <td className="num">{fmt.int(r.pixels)}</td>
            <td>
              <Swatch hex={meta.palette[r.favoriteColor]} />
            </td>
            <td>{at(r.firstT)}</td>
            <td>{at(r.lastT)}</td>
            <td className="num">{fmt.int(r.totalPlacements)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function PixelsTable({ rows, meta, range }: { rows: PixelRow[]; meta: Meta; range: Range }) {
  const { t } = useI18n()
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.common.rank}</th>
          <th scope="col">{t.common.pixel}</th>
          <th scope="col" className="num">{t.boards.changes}</th>
          <th scope="col" className="num">{t.common.users}</th>
          <th scope="col">{t.boards.dominantColor}</th>
          <th scope="col">
            <span className="sr-only">{t.common.link}</span>
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={`${r.x},${r.y}`}>
            <td className="num">{i + 1}</td>
            <th scope="row" className="num">
              {r.x}, {r.y}
            </th>
            <td className="num">{fmt.int(r.changes)}</td>
            <td className="num">{fmt.int(r.users)}</td>
            <td>
              <Swatch hex={meta.palette[r.favoriteColor]} />
            </td>
            <td>
              <a href={href('timelapse', { t: Math.min(range.to, meta.endT + 1), x: r.x, y: r.y })}>{t.common.see}</a>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function ColorsTable({ rows, meta }: { rows: ColorRow[]; meta: Meta }) {
  const { t } = useI18n()
  const total = rows.reduce((sum, r) => sum + r.placements, 0)
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t.common.rank}</th>
          <th scope="col">{t.common.color}</th>
          <th scope="col" className="num">{t.common.placements}</th>
          <th scope="col" className="num">{t.boards.share}</th>
          <th scope="col" className="num">{t.common.users}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.color}>
            <td className="num">{i + 1}</td>
            <th scope="row">
              <Swatch hex={meta.palette[r.color]} />
            </th>
            <td className="num">{fmt.int(r.placements)}</td>
            <td className="num">{fmt.pct(r.placements / total)}</td>
            <td className="num">{fmt.int(r.users)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}
