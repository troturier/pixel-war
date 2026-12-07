import { useEffect, useState } from 'react'
import { api, type Meta, type PixelHistory } from '../api'
import { Swatch, UserButton } from '../components/Swatch'
import { fmt, formatDate, type TimeZoneMode } from '../format'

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
          Pixel {x}, {y}
        </h2>
        <button type="button" className="icon" onClick={onClose} aria-label="Fermer le panneau du pixel">
          ✕
        </button>
      </header>
      <p>
        Couleur à cet instant : <Swatch hex={meta.palette[currentColor]} />
      </p>
      {error && <p className="error">{error}</p>}
      {!data && !error && <p className="loading">Chargement de l'historique…</p>}
      {data && (
        <>
          <p>
            <strong>{fmt.int(data.changes)}</strong> modifications par <strong>{fmt.int(data.users)}</strong>{' '}
            utilisateurs.
          </p>
          <p className="history-head">
            <span className="muted small">Avant le {formatDate(meta.t0EpochMs + before, tz, 'full')}</span>
            {before !== t && (
              <button type="button" onClick={() => setBefore(t)}>
                Actualiser
              </button>
            )}
          </p>
          {data.history.length === 0 && <p className="muted">Aucune modification avant cet instant.</p>}
          <ol className="history">
            {data.history.map((h, i) => (
              <li key={i}>
                <button type="button" className="link" onClick={() => onSeek(h.t + 1)} title="Aller à ce moment">
                  {formatDate(meta.t0EpochMs + h.t, tz, 'full')}
                </button>
                <Swatch hex={meta.palette[h.color]} label="" />
                {h.rectangle ? <span className="badge">modération</span> : <UserButton user={h.user} hash={h.hash} onUser={onUser} />}
              </li>
            ))}
          </ol>
          {data.history.length === 100 && (
            <p className="muted small">Seules les {data.history.length} modifications les plus proches sont affichées.</p>
          )}
        </>
      )}
    </aside>
  )
}
