import { useEffect, useRef, useState } from 'react'
import { api, type Meta, type UserDetail } from '../api'
import { fmt, formatDate, formatDuration, type TimeZoneMode } from '../format'
import { href } from '../route'
import { Swatch } from './Swatch'

interface Props {
  meta: Meta
  user: number
  tz: TimeZoneMode
  onClose: () => void
}

export function UserDialog({ meta, user, tz, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [detail, setDetail] = useState<UserDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  useEffect(() => {
    const abort = new AbortController()
    setDetail(null)
    setError(null)
    api
      .user(user, abort.signal)
      .then(setDetail)
      .catch((e) => !abort.signal.aborted && setError(String(e)))
    return () => abort.abort()
  }, [user])

  const at = (t: number) => formatDate(meta.t0EpochMs + t, tz, 'short')

  return (
    <dialog
      ref={ref}
      className="user-dialog"
      aria-labelledby="user-dialog-title"
      onClose={onClose}
      // Fermeture au clic sur le fond (le clic sur le contenu a pour cible un descendant).
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <header>
        <h2 id="user-dialog-title">Utilisateur #{user}</h2>
        <button type="button" className="icon" onClick={() => ref.current?.close()} aria-label="Fermer">
          ✕
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {!detail && !error && <p className="loading">Chargement…</p>}
      {detail && (
        <>
          <p className="mono muted hash">{detail.hash}</p>
          <dl className="facts">
            <div>
              <dt>Placements</dt>
              <dd>{fmt.int(detail.n)}</dd>
            </div>
            <div>
              <dt>Premier pixel</dt>
              <dd>{at(detail.firstT)}</dd>
            </div>
            <div>
              <dt>Dernier pixel</dt>
              <dd>{at(detail.lastT)}</dd>
            </div>
            <div>
              <dt>Présence</dt>
              <dd>{formatDuration(detail.lastT - detail.firstT)}</dd>
            </div>
          </dl>

          <h3>Couleurs utilisées</h3>
          <div className="color-bar" role="img" aria-label="Répartition des couleurs utilisées">
            {detail.colors.map((c) => (
              <span
                key={c.color}
                style={{ flexGrow: c.placements, background: meta.palette[c.color] }}
                title={`${meta.palette[c.color]} : ${fmt.int(c.placements)}`}
              />
            ))}
          </div>

          <h3>Derniers placements</h3>
          <div className="table-wrapper" tabIndex={0} role="region" aria-label="Derniers placements de l'utilisateur">
            <table>
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Pixel</th>
                  <th scope="col">Couleur</th>
                  <th scope="col">
                    <span className="sr-only">Lien</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {detail.placements.map((p, i) => (
                  <tr key={i}>
                    <td>{at(p.t)}</td>
                    <td className="num">
                      {p.x}, {p.y}
                    </td>
                    <td>
                      <Swatch hex={meta.palette[p.color]} />
                    </td>
                    <td>
                      <a href={href('timelapse', { t: p.t + 1, x: p.x, y: p.y })} onClick={() => ref.current?.close()}>
                        Voir
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {detail.n > detail.placements.length && (
            <p className="muted small">
              {fmt.int(detail.placements.length)} plus récents sur {fmt.int(detail.n)}.
            </p>
          )}
        </>
      )}
    </dialog>
  )
}
