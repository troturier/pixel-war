import { useEffect, useState } from 'react'
import { About } from './about/About'
import { api, type Meta, type Stats } from './api'
import { UserDialog } from './components/UserDialog'
import { timeZoneLabel, type TimeZoneMode } from './format'
import { href, useRoute } from './route'
import { StatsView } from './stats/StatsView'
import { Timelapse } from './timelapse/Timelapse'

function readTimeZone(): TimeZoneMode {
  try {
    return localStorage.getItem('tz') === 'local' ? 'local' : 'utc'
  } catch {
    return 'utc'
  }
}

export default function App() {
  const route = useRoute()
  const [meta, setMeta] = useState<Meta | null>(null)
  const [stats, setStats] = useState<Stats | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [tz, setTz] = useState<TimeZoneMode>(readTimeZone)
  const [user, setUser] = useState<number | null>(null)

  useEffect(() => {
    Promise.all([api.meta(), api.stats()])
      .then(([m, s]) => {
        setMeta(m)
        setStats(s)
      })
      .catch((e) => setError(String(e)))
  }, [])

  const changeTz = (value: TimeZoneMode) => {
    setTz(value)
    try {
      localStorage.setItem('tz', value)
    } catch {
      // Préférence non persistée : sans conséquence.
    }
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>
          <span className="logo" aria-hidden="true" />
          Pixel War <span className="muted">r/place 2022</span>
        </h1>
        <nav aria-label="Vues">
          <a href={href('timelapse')} aria-current={route.view === 'timelapse' ? 'page' : undefined}>
            Timelapse
          </a>
          <a href={href('stats')} aria-current={route.view === 'stats' ? 'page' : undefined}>
            Statistiques
          </a>
          <a href={href('about')} aria-current={route.view === 'about' ? 'page' : undefined}>
            À propos
          </a>
        </nav>
        <label className="tz">
          Fuseau
          <select value={tz} onChange={(e) => changeTz(e.target.value as TimeZoneMode)}>
            <option value="utc">UTC</option>
            <option value="local">Local ({timeZoneLabel('local')})</option>
          </select>
        </label>
      </header>

      {error && <p className="error">Impossible de joindre l'API : {error}</p>}
      {!error && (!meta || !stats) && <p className="loading">Chargement des données…</p>}
      {meta && stats && (
        <main>
          {route.view === 'timelapse' && (
            <Timelapse meta={meta} stats={stats} tz={tz} params={route.params} onUser={setUser} />
          )}
          {route.view === 'stats' && <StatsView meta={meta} stats={stats} tz={tz} onUser={setUser} />}
          {route.view === 'about' && <About meta={meta} stats={stats} tz={tz} />}
        </main>
      )}
      {meta && user !== null && <UserDialog meta={meta} user={user} tz={tz} onClose={() => setUser(null)} />}
    </div>
  )
}
