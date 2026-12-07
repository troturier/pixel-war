export type TimeZoneMode = 'utc' | 'local'

// The active locale is set by I18nProvider; formatters are cached per locale.
let locale = 'fr-FR'

export function setFormatLocale(value: string): void {
  locale = value
}

const numberFormats = new Map<string, Intl.NumberFormat>()

function numberFormat(kind: string, options: Intl.NumberFormatOptions): Intl.NumberFormat {
  const key = `${locale}:${kind}`
  let f = numberFormats.get(key)
  if (!f) {
    f = new Intl.NumberFormat(locale, options)
    numberFormats.set(key, f)
  }
  return f
}

export const fmt = {
  int: (n: number) => numberFormat('int', {}).format(n),
  compact: (n: number) => numberFormat('compact', { notation: 'compact', maximumFractionDigits: 1 }).format(n),
  dec: (n: number) => numberFormat('dec', { maximumFractionDigits: 1 }).format(n),
  pct: (n: number) => numberFormat('pct', { style: 'percent', maximumFractionDigits: 1 }).format(n),
}

type DateStyle = 'full' | 'short' | 'day' | 'time'

const dateTimeFormats = new Map<string, Intl.DateTimeFormat>()

function dateTimeFormat(tz: TimeZoneMode, style: DateStyle): Intl.DateTimeFormat {
  const key = `${locale}:${tz}:${style}`
  let f = dateTimeFormats.get(key)
  if (!f) {
    const timeZone = tz === 'utc' ? 'UTC' : undefined
    const options: Intl.DateTimeFormatOptions =
      style === 'full'
        ? { weekday: 'short', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit', second: '2-digit' }
        : style === 'short'
          ? { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }
          : style === 'day'
            ? { weekday: 'short', day: 'numeric', month: 'short' }
            : { hour: '2-digit', minute: '2-digit' }
    f = new Intl.DateTimeFormat(locale, { ...options, timeZone, hourCycle: 'h23' })
    dateTimeFormats.set(key, f)
  }
  return f
}

/** Formats an absolute epoch time. */
export function formatDate(epochMs: number, tz: TimeZoneMode, style: DateStyle = 'short'): string {
  return dateTimeFormat(tz, style).format(epochMs)
}

export function timeZoneLabel(tz: TimeZoneMode): string {
  return tz === 'utc' ? 'UTC' : Intl.DateTimeFormat().resolvedOptions().timeZone
}

const pad = (n: number) => String(n).padStart(2, '0')

/** Value for an <input type="datetime-local"> showing epochMs in the chosen zone. */
export function toInputValue(epochMs: number, tz: TimeZoneMode): string {
  const d = new Date(epochMs)
  const [y, mo, day, h, mi, s] =
    tz === 'utc'
      ? [d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()]
      : [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()]
  return `${y}-${pad(mo)}-${pad(day)}T${pad(h)}:${pad(mi)}:${pad(s)}`
}

/** Parses an <input type="datetime-local"> value in the chosen zone; NaN when empty or invalid. */
export function fromInputValue(value: string, tz: TimeZoneMode): number {
  if (!value) return NaN
  return tz === 'utc' ? Date.parse(`${value}Z`) : new Date(value).getTime()
}

export function formatDuration(ms: number): string {
  const totalMinutes = Math.round(ms / 60000)
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  return h > 0 ? `${h} h ${pad(m)}` : `${m} min`
}
