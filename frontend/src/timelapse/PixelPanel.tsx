import { useEffect, useState } from 'react'
import { api, type Meta, type PixelHistory } from '../api'
import { Swatch, UserButton } from '../components/Swatch'
import { formatDate, type TimeZoneMode } from '../format'
import { useI18n } from '../i18n'

interface Props {
  meta: Meta
  tz: TimeZoneMode
  x: number
  y: number
  t: number
  selectedAt: number
  currentColor: number
  onSeek: (t: number) => void
  onUser: (user: number) => void
  onClose: () => void
}

export function PixelPanel({ meta, tz, x, y, t, selectedAt, currentColor, onSeek, onUser, onClose }: Props) {
  const { t: m } = useI18n()
  const [data, setData] = useState<PixelHistory | null>(null)
  const [error, setError] = useState<string | null>(null)
  // History is fetched up to the playhead when the pixel is selected, or on demand.
  const [before, setBefore] = useState(selectedAt)

  useEffect(() => {
    const abort = new AbortController()
    setData(null)
    setError(null)
    api
      .pixel(x, y, before, abort.signal)
      .then(setData)
      .catch((e) => !abort.signal.aborted && setError(String(e)))
    return () => abort.abort()
  }, [x, y, before])

  return (
    <aside className="pixel-panel" aria-labelledby="pixel-panel-title">
      <header>
        <h2 id="pixel-panel-title">
          {m.pixel.title(x, y)}</h2>
        <button type="button" className="icon" onClick={onClose} aria-label={m.pixel.closePanel}>
          ✕
        </button>
      </header>
      <p>
        {m.pixel.currentColor} <Swatch hex={meta.palette[currentColor]} />
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="loading">{m.pixel.loadingHistory}</p>}
      {data && (
        <>
          <p>{m.pixel.changes(data.changes, data.users)}</p>
          <p className="history-head">
            <span className="muted small">{m.pixel.before(formatDate(meta.t0EpochMs + before, tz, 'full'))}</span>
            {before !== t && (
              <button type="button" onClick={() => setBefore(t)}>
                {m.pixel.refresh}
              </button>
            )}
          </p>
          {data.history.length === 0 && <p className="muted">{m.pixel.none}</p>}
          <ol className="history">
            {data.history.map((h, i) => (
              <li key={i}>
                <button type="button" className="link" onClick={() => onSeek(h.t + 1)} title={m.pixel.goTo}>
                  {formatDate(meta.t0EpochMs + h.t, tz, 'full')}
                </button>
                <Swatch hex={meta.palette[h.color]} label="" />
                {h.rectangle ? <span className="badge">{m.pixel.moderation}</span> : <UserButton user={h.user} hash={h.hash} onUser={onUser} />}
              </li>
            ))}
          </ol>
          {data.history.length === 100 && (
            <p className="muted small">{m.pixel.truncated(data.history.length)}</p>
          )}
        </>
      )}
    </aside>
  )
}
