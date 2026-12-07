import { api, type EventChunk, type Meta } from '../api'

const MIN_CHUNK_MS = 15_000
const MAX_CHUNK_MS = 60 * 60 * 1000 // the API refuses longer spans

interface QueuedChunk extends EventChunk {
  next: number // index of the first event not applied yet
}

/**
 * Timelapse engine, independent from React: holds the canvas image, streams events
 * from the API ahead of the playhead and applies them as time advances.
 */
export class Player {
  readonly size: number
  readonly endT: number
  readonly image: ImageData
  /** Palette index of every pixel, for hover information. */
  readonly colors: Uint8Array

  t = 0
  speed = 60
  playing = false
  loading = false
  /** Set when the image changed and must be painted again. */
  dirty = true
  error: string | null = null

  private readonly palette: Uint32Array
  private readonly pixels: Uint32Array
  private queue: QueuedChunk[] = []
  private loadedUntil = 0
  private fetching = false
  private generation = 0
  private abort = new AbortController()

  constructor(meta: Meta) {
    this.size = meta.size
    this.endT = meta.endT + 1
    this.image = new ImageData(this.size, this.size)
    this.pixels = new Uint32Array(this.image.data.buffer)
    this.colors = new Uint8Array(this.size * this.size)
    // ImageData is RGBA in memory, i.e. ABGR once read as little-endian 32-bit words.
    this.palette = new Uint32Array(
      meta.palette.map((hex) => {
        const v = parseInt(hex.slice(1), 16)
        return ((0xff << 24) | ((v & 0xff) << 16) | (v & 0xff00) | (v >> 16)) >>> 0
      }),
    )
  }

  /** True while playback waits for events that are still downloading. */
  get buffering(): boolean {
    return this.playing && !this.loading && this.loadedUntil <= this.t && this.t < this.endT
  }

  async seek(t: number): Promise<void> {
    t = Math.min(Math.max(0, Math.round(t)), this.endT)
    const generation = ++this.generation
    this.abort.abort()
    this.abort = new AbortController()
    this.queue = []
    this.fetching = false
    this.loading = true
    this.t = t
    try {
      const canvas = await api.canvas(t, this.abort.signal)
      if (generation !== this.generation) return
      this.colors.set(canvas)
      for (let i = 0; i < canvas.length; i++) this.pixels[i] = this.palette[canvas[i]]
      this.loadedUntil = t
      this.dirty = true
      this.error = null
    } catch (e) {
      if (generation === this.generation && !this.abort.signal.aborted) this.error = String(e)
      return
    } finally {
      if (generation === this.generation) this.loading = false
    }
    this.prefetch()
  }

  /** Advances playback by dtMs of real time. */
  tick(dtMs: number): void {
    if (!this.playing || this.loading) return
    let target = this.t + dtMs * this.speed
    if (target >= this.endT) {
      target = this.endT
      this.playing = false
    }
    const reachable = Math.min(target, this.loadedUntil)
    this.applyUntil(reachable)
    this.t = Math.max(this.t, reachable)
    this.prefetch()
  }

  setSpeed(speed: number): void {
    this.speed = speed
    this.prefetch()
  }

  play(): void {
    if (this.t >= this.endT) void this.seek(0)
    this.playing = true
    this.prefetch()
  }

  private applyUntil(target: number): void {
    const { pixels, colors, palette, size } = this
    while (this.queue.length > 0) {
      const chunk = this.queue[0]
      const { t, p } = chunk
      let i = chunk.next
      for (; i < t.length && t[i] < target; i++) {
        const v = p[i]
        const index = (v & 0x7ff) + ((v >>> 11) & 0x7ff) * size
        const color = v >>> 22
        colors[index] = color
        pixels[index] = palette[color]
      }
      if (i !== chunk.next) this.dirty = true
      chunk.next = i
      if (i < t.length) break
      this.queue.shift()
    }
  }

  /** Keeps roughly three seconds of playback downloaded ahead of the playhead. */
  private prefetch(): void {
    if (this.fetching || this.loading || this.loadedUntil >= this.endT) return
    const span = Math.min(Math.max(this.speed * 1500, MIN_CHUNK_MS), MAX_CHUNK_MS)
    if (this.loadedUntil - this.t > 2 * span) return

    const from = this.loadedUntil
    const to = Math.min(from + span, this.endT)
    const generation = this.generation
    this.fetching = true
    api
      .events(from, to, this.abort.signal)
      .then((chunk) => {
        if (generation !== this.generation) return
        this.queue.push({ ...chunk, next: 0 })
        this.loadedUntil = to
      })
      .catch((e) => {
        if (generation === this.generation && !this.abort.signal.aborted) this.error = String(e)
      })
      .finally(() => {
        if (generation !== this.generation) return
        this.fetching = false
        if (!this.error) this.prefetch()
      })
  }
}
