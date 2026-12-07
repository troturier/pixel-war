import { useEffect, useRef, useState } from 'react'
import { api, type Meta } from '../api'
import { fmt } from '../format'

// Sequential ramp in a single hue (orange), from near-black to bright, over percentile ranks.
const RAMP_FROM = [24, 12, 4]
const RAMP_TO = [255, 214, 120]
const RAMP_MID = [235, 104, 52]

function ramp(v: number): [number, number, number] {
  const k = v / 255
  const [a, b, f] = k < 0.6 ? [RAMP_FROM, RAMP_MID, k / 0.6] : [RAMP_MID, RAMP_TO, (k - 0.6) / 0.4]
  return [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * f)) as [number, number, number]
}

export function Heatmap({ meta }: { meta: Meta }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [quantiles, setQuantiles] = useState<number[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    api
      .heatmap()
      .then(({ values, quantiles }) => {
        const ctx = canvasRef.current?.getContext('2d')
        if (!ctx) return
        const lut = new Uint32Array(256)
        for (let v = 0; v < 256; v++) {
          const [r, g, b] = ramp(v)
          lut[v] = ((0xff << 24) | (b << 16) | (g << 8) | r) >>> 0
        }
        const image = new ImageData(meta.size, meta.size)
        const pixels = new Uint32Array(image.data.buffer)
        for (let i = 0; i < values.length; i++) pixels[i] = lut[values[i]]
        ctx.putImageData(image, 0, 0)
        setQuantiles(quantiles)
      })
      .catch((e) => setError(String(e)))
  }, [meta])

  const legend = `linear-gradient(to right, ${[0, 64, 128, 153, 200, 255].map((v) => `rgb(${ramp(v).join(' ')})`).join(', ')})`

  return (
    <figure className="heatmap">
      <figcaption>Nombre de modifications par pixel (teintes réparties par centiles)</figcaption>
      {error && <p className="error">{error}</p>}
      <canvas ref={canvasRef} width={meta.size} height={meta.size} role="img" aria-label="Carte de chaleur des modifications par pixel" />
      <div className="legend">
        <span>Moins disputé</span>
        <span className="ramp" style={{ background: legend }} aria-hidden="true" />
        <span>Plus disputé</span>
      </div>
      {quantiles && (
        <p className="muted small">
          Médiane : {fmt.int(quantiles[2])} modifications par pixel. Un quart des pixels en compte moins de{' '}
          {fmt.int(quantiles[1])}, 10 % plus de {fmt.int(quantiles[4])}, 1 % plus de {fmt.int(quantiles[5])} (maximum{' '}
          {fmt.int(quantiles[6])}).
        </p>
      )}
    </figure>
  )
}
