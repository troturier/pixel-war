// Typed access to the backend API. Times are milliseconds since the first placement (t0).

export interface Expansion {
  t: number
  width: number
  height: number
}

export interface Meta {
  t0EpochMs: number
  endT: number
  size: number
  keyframeIntervalMs: number
  palette: string[]
  expansions: Expansion[]
}

export interface ActivityPoint {
  t: number
  placements: number
  users: number
  newUsers: number
}

export interface Stats {
  summary: {
    placements: number
    modRectangles: number
    durationMs: number
    users: number
    meanPerUser: number
    medianPerUser: number
    maxPerUser: number
    singlePixelUsers: number
    pixelChanges: number
    pixelsTouched: number
    canvasPixels: number
    peakMinute: { t: number; placements: number; users: number }
  }
  bucketMs: number
  activity: ActivityPoint[]
  colors: { color: number; placements: number; users: number }[]
  colorHours: { t: number; color: number; placements: number }[]
  userHistogram: { bucket: string; users: number }[]
  activeSpanHours: { hours: number; users: number }[]
  hotPixels: { x: number; y: number; changes: number }[]
}

export interface UserRow {
  user: number
  hash: string
  placements: number
  pixels: number
  favoriteColor: number
  firstT: number
  lastT: number
  totalPlacements: number
}

export interface PixelRow {
  x: number
  y: number
  changes: number
  users: number
  favoriteColor: number
}

export interface ColorRow {
  color: number
  placements: number
  users: number
}

export interface PixelHistory {
  x: number
  y: number
  changes: number
  users: number
  history: { t: number; user: number; hash: string; color: number; rectangle: boolean }[]
}

export interface UserDetail {
  user: number
  hash: string
  n: number
  firstT: number
  lastT: number
  colors: { color: number; placements: number }[]
  placements: { t: number; x: number; y: number; color: number }[]
}

export interface EventChunk {
  t: Uint32Array
  p: Uint32Array
}

async function get(path: string, signal?: AbortSignal): Promise<Response> {
  const res = await fetch(`/api/${path}`, { signal })
  if (!res.ok) throw new Error(`Erreur ${res.status} sur /api/${path}`)
  return res
}

async function json<T>(path: string, signal?: AbortSignal): Promise<T> {
  return (await get(path, signal)).json() as Promise<T>
}

function range(from: number, to: number): string {
  return `from=${Math.round(from)}&to=${Math.round(to)}`
}

export const api = {
  meta: () => json<Meta>('meta'),
  stats: () => json<Stats>('stats'),

  async canvas(t: number, signal?: AbortSignal): Promise<Uint8Array> {
    const res = await get(`canvas?t=${Math.round(t)}`, signal)
    return new Uint8Array(await res.arrayBuffer())
  },

  async events(from: number, to: number, signal?: AbortSignal): Promise<EventChunk> {
    const buf = await (await get(`events?${range(from, to)}`, signal)).arrayBuffer()
    const n = new Uint32Array(buf, 0, 1)[0]
    return { t: new Uint32Array(buf, 4, n), p: new Uint32Array(buf, 4 + n * 4, n) }
  },

  /** Percentile rank of every pixel (0-255) and the counts at 0, 25, 50, 75, 90, 99 and 100 %. */
  async heatmap(): Promise<{ values: Uint8Array; quantiles: number[] }> {
    const res = await get('heatmap')
    const quantiles = (res.headers.get('X-Quantiles') ?? '').split(',').map(Number)
    return { values: new Uint8Array(await res.arrayBuffer()), quantiles }
  },

  users: (from: number, to: number, limit: number, signal?: AbortSignal) =>
    json<UserRow[]>(`leaderboard/users?${range(from, to)}&limit=${limit}`, signal),
  pixels: (from: number, to: number, limit: number, signal?: AbortSignal) =>
    json<PixelRow[]>(`leaderboard/pixels?${range(from, to)}&limit=${limit}`, signal),
  colors: (from: number, to: number, signal?: AbortSignal) =>
    json<ColorRow[]>(`leaderboard/colors?${range(from, to)}`, signal),

  pixel: (x: number, y: number, before: number, signal?: AbortSignal) =>
    json<PixelHistory>(`history/${x}/${y}?before=${Math.round(before)}&limit=100`, signal),
  user: (user: number, signal?: AbortSignal) => json<UserDetail>(`user/${user}?limit=100`, signal),
}
