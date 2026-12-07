import { useEffect, useRef, useState } from 'react'
import { api, type Meta, type UserDetail } from '../api'
import { fmt, formatDate, formatDuration, type TimeZoneMode } from '../format'
import { useI18n } from '../i18n'
import { href } from '../route'
import { Swatch } from './Swatch'

interface Props {
  meta: Meta
  user: number
  tz: TimeZoneMode
  onClose: () => void
}

export function UserDialog({ meta, user, tz, onClose }: Props) {
  const { t } = useI18n()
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
      // Close on a backdrop click (a click on the content targets a descendant).
      onClick={(e) => e.target === ref.current && ref.current.close()}
    >
      <header>
        <h2 id="user-dialog-title">{t.user.title(user)}</h2>
        <button type="button" className="icon" onClick={() => ref.current?.close()} aria-label={t.common.close}>
          ✕
        </button>
      </header>
      {error && <p className="error">{error}</p>}
      {!detail && !error && <p className="loading">{t.common.loading}</p>}
      {detail && (
        <>
          <p className="mono muted hash">{detail.hash}</p>
          <dl className="facts">
            <div>
              <dt>{t.common.placements}</dt>
              <dd>{fmt.int(detail.n)}</dd>
            </div>
            <div>
              <dt>{t.user.firstPixel}</dt>
              <dd>{at(detail.firstT)}</dd>
            </div>
            <div>
              <dt>{t.user.lastPixel}</dt>
              <dd>{at(detail.lastT)}</dd>
            </div>
            <div>
              <dt>{t.user.presence}</dt>
              <dd>{formatDuration(detail.lastT - detail.firstT)}</dd>
            </div>
          </dl>

          <h3>{t.user.colorsUsed}</h3>
          <div className="color-bar" role="img" aria-label={t.user.colorsAria}>
            {detail.colors.map((c) => (
              <span
                key={c.color}
                style={{ flexGrow: c.placements, background: meta.palette[c.color] }}
                title={`${meta.palette[c.color]} : ${fmt.int(c.placements)}`}
              />
            ))}
          </div>

          <h3>{t.user.recent}</h3>
          <div className="table-wrapper" tabIndex={0} role="region" aria-label={t.user.recentAria}>
            <table>
              <thead>
                <tr>
                  <th scope="col">{t.common.date}</th>
                  <th scope="col">{t.common.pixel}</th>
                  <th scope="col">{t.common.color}</th>
                  <th scope="col">
                    <span className="sr-only">{t.common.link}</span>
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
                        {t.common.see}
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {detail.n > detail.placements.length && (
            <p className="muted small">
              {t.user.truncated(detail.placements.length, detail.n)}
            </p>
          )}
        </>
      )}
    </dialog>
  )
}
