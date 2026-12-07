import { fmt, formatDate, timeZoneLabel } from '../format'
import { href } from '../route'
import {
  DATA_URL,
  EXAMPLE_ROW,
  ExternalLink,
  FIRST_PIXEL_AT_ORIGIN,
  LAST_COLORED_PIXEL,
  MOD_RECTANGLE,
  PALETTE_STEPS,
  POST_2017_URL,
  POST_URL,
  SHORT_GAPS,
  type AboutProps,
} from './shared'

export function AboutEn({ meta, stats, tz }: AboutProps) {
  const date = (epoch: number) => formatDate(epoch, tz, 'full')
  const t = (epoch: number) => epoch - meta.t0EpochMs
  const end = meta.t0EpochMs + meta.endT
  const [, firstExpansion, secondExpansion] = meta.expansions
  const s = stats.summary

  return (
    <article className="about">
      <header className="card">
        <h2>About</h2>
        <p>
          For April Fools' Day 2022, Reddit opened <strong>r/place</strong>: a shared canvas where every user could
          place one colored pixel, then had to wait before placing another. In a little over 83 hours,{' '}
          {fmt.int(s.users)} accounts placed {fmt.int(s.placements)} pixels. Alone, nobody could draw anything
          recognizable: every flag, logo or character on the final canvas is the work of hundreds or thousands of
          coordinated people.
        </p>
        <p className="muted small">
          Dates on this page are shown in {timeZoneLabel(tz)} (change it at the top right). Values tagged "data" were
          checked against the dataset itself.
        </p>
      </header>

      <section className="card" aria-labelledby="rules-title">
        <h2 id="rules-title">The rules</h2>
        <ul className="facts-list">
          <li>
            <strong>One canvas, one pixel at a time.</strong> Everyone draws on the same canvas. Placing a pixel
            replaces the previous color of that tile, whoever placed it.
          </li>
          <li>
            <strong>One pixel every 5 minutes.</strong> After each pixel, you had to wait before placing another one.{' '}
            <span className="source">Data</span> 99.9% of the gaps between two pixels of the same user last at least
            300 seconds. There are still {fmt.int(SHORT_GAPS)} shorter ones, out of more than 150 million: the dataset
            does not say why.
          </li>
          <li>
            <strong>A growing canvas.</strong> 1000 × 1000 pixels at first, then 2000 × 1000 on{' '}
            {date(meta.t0EpochMs + firstExpansion.t)}, then 2000 × 2000 on {date(meta.t0EpochMs + secondExpansion.t)}.{' '}
            <span className="source">Data</span>
          </li>
          <li>
            <strong>A wider palette.</strong> {PALETTE_STEPS.join(', then ')} colors: 8 new shades came with each
            expansion. <span className="source">Data</span>
          </li>
          <li>
            <strong>Moderation.</strong> Moderators could cover inappropriate content with a plain colored rectangle.
            They did it {s.modRectangles} times, for instance on {date(MOD_RECTANGLE.epoch)} (
            <a href={href('timelapse', { t: t(MOD_RECTANGLE.epoch) + 60_000, x: MOD_RECTANGLE.x, y: MOD_RECTANGLE.y })}>
              view
            </a>
            ). <span className="source">Data</span>
          </li>
          <li>
            <strong>A white ending.</strong> In the last hours, only white remained available: the canvas was
            gradually erased. The last colored pixel was placed on {date(LAST_COLORED_PIXEL)} (
            <a href={href('timelapse', { t: t(LAST_COLORED_PIXEL) + 1000 })}>view the canvas at that moment</a>), the
            very last pixel on {date(end)}. <span className="source">Data</span>
          </li>
        </ul>
      </section>

      <section className="card" aria-labelledby="teams-title">
        <h2 id="teams-title">Drawing with thousands of people</h2>
        <p>
          At one pixel every 5 minutes, a 100 × 100 pixel drawing would take a single person{' '}
          <strong>almost 35 days</strong> without sleep. With 10,000 people each placing the right pixel in the
          right spot, it appears in <strong>5 minutes</strong>. So r/place is all about organization: knowing what to
          draw, where, and who places which pixel.
        </p>

        <ol className="steps">
          <li>
            <h3>Gather</h3>
            <p>
              Communities form around a shared interest: a country, a video game, a team, a streamer, a subreddit.
              They coordinate outside the canvas, on their subreddit, on Discord servers and during Twitch streams
              where tens of thousands of viewers follow instructions live.
            </p>
          </li>
          <li>
            <h3>Pick a spot and a template</h3>
            <p>
              The group targets a free or poorly defended area, then draws its artwork pixel by pixel in a{' '}
              <strong>template</strong>: an image at exact scale, each pixel in a palette color. The template also
              gives the coordinates where the artwork starts.
            </p>
          </li>
          <li>
            <h3>Overlay the template on the canvas</h3>
            <p>
              Browser scripts called <strong>overlays</strong> show the template semi-transparently on top of the
              canvas. Each participant immediately sees which tiles have the wrong color and places a pixel there. With
              no further coordination, thousands of people work on the same drawing without getting in each other's way.
            </p>
          </li>
          <li>
            <h3>Defend and repair</h3>
            <p>
              An artwork is never finished: anyone can damage it, pixel by pixel. Communities therefore keep a
              permanent presence to repair the damage, day and night, taking turns across time zones. The most
              contested pixel of the canvas changed color {fmt.int(stats.hotPixels[0].changes)} times (
              <a href={href('timelapse', { x: stats.hotPixels[0].x, y: stats.hotPixels[0].y })}>view</a>).
            </p>
          </li>
          <li>
            <h3>Negotiate borders</h3>
            <p>
              Space runs out fast. Neighbors form alliances, share borders, sometimes include each other's drawing in
              their own, or join forces against a common enemy. Other groups attack: raids launched by streamers,
              conflicts between neighboring countries, or communities such as "The Void" whose goal is to cover
              everything in black.
            </p>
          </li>
          <li>
            <h3>Automate, sometimes</h3>
            <p>
              Some communities handed out tasks with tools that tell each participant which pixel to place, or even
              place it for them. Full automation with bots counted as cheating and drew heavy criticism.
            </p>
          </li>
        </ol>

        <p className="muted small">
          This section relies on what communities have told about the event, not on the dataset: it only contains
          pixels, not the conversations behind them. Traces of coordination still show: in the Statistics view, the
          number of placements per 5 minutes almost exactly follows the number of active users, each placing at most
          one pixel per period.
        </p>
      </section>

      <section className="card" aria-labelledby="data-title">
        <h2 id="data-title">The data released by Reddit</h2>
        <p>
          After the event, Reddit released all of its data in <ExternalLink url={POST_URL}>a post on r/place</ExternalLink>
          , hoping the community would build meaningful and beautiful things with it. What follows summarizes it.
        </p>

        <h3>Images and video</h3>
        <ul>
          <li>
            The canvas at the last moment before only white was allowed:{' '}
            <ExternalLink url={`${DATA_URL}/final_place.png`}>final_place.png</ExternalLink>, also at ×2, ×3, ×4 and ×8
            resolution (
            {[2, 3, 4, 8].map((k, i) => (
              <span key={k}>
                {i > 0 && ', '}
                <ExternalLink url={`${DATA_URL}/final_place_${k}x.png`}>{k}x</ExternalLink>
              </span>
            ))}
            ).
          </li>
          <li>
            The official full-resolution timelapse of the whole event:{' '}
            <ExternalLink url={`${DATA_URL}/place_2022_official_timelapse.mp4`}>
              place_2022_official_timelapse.mp4
            </ExternalLink>
            .
          </li>
        </ul>

        <h3>Tile placements</h3>
        <p>
          Every pixel placed during r/place is listed in a compressed CSV file, one row per pixel, with four columns:
        </p>
        <div className="table-wrapper" tabIndex={0} role="region" aria-label="Dataset columns">
          <table>
            <thead>
              <tr>
                <th scope="col">Column</th>
                <th scope="col">Content</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th scope="row" className="mono">timestamp</th>
                <td>UTC date and time of the placement</td>
              </tr>
              <tr>
                <th scope="row" className="mono">user_id</th>
                <td className="wrap">
                  hashed identifier of the author. It is not their Reddit id: it only allows linking pixels placed by
                  the same user.
                </td>
              </tr>
              <tr>
                <th scope="row" className="mono">pixel_color</th>
                <td>hex code of the color placed</td>
              </tr>
              <tr>
                <th scope="row" className="mono">coordinate</th>
                <td className="wrap">
                  "x,y" position. (0, 0) is the top left corner, (1999, 0) the top right corner, (0, 1999) and (1999,
                  1999) the bottom corners of the fully expanded canvas.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p>Example row given by Reddit:</p>
        <pre className="code">{EXAMPLE_ROW}</pre>
        <p className="muted small">
          The post presents this row as the first placement at (0, 0). In the data, the first pixel placed on that tile
          actually dates from {date(FIRST_PIXEL_AT_ORIGIN)} (orange, #FFA800).
        </p>
        <p>
          When moderators used their rectangle tool, the coordinate holds four values instead of two: "x1,y1,x2,y2",
          the upper left and lower right corners. The color applies to every tile between those two points, inclusive.
        </p>

        <h3>Download</h3>
        <ul>
          <li>
            79 files, from{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history-000000000000.csv.gzip`}>
              …000000000000.csv.gzip
            </ExternalLink>{' '}
            to{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history-000000000078.csv.gzip`}>
              …000000000078.csv.gzip
            </ExternalLink>
            , listed on <ExternalLink url={`${DATA_URL}/canvas-history/index.html`}>an index page</ExternalLink>. This
            is what this application downloads.
          </li>
          <li>
            Or a single large file:{' '}
            <ExternalLink url={`${DATA_URL}/canvas-history/2022_place_canvas_history.csv.gzip`}>
              2022_place_canvas_history.csv.gzip
            </ExternalLink>
            .
          </li>
          <li>
            Data from the previous edition, in 2017, is still available in{' '}
            <ExternalLink url={POST_2017_URL}>another post</ExternalLink>.
          </li>
        </ul>
        <p className="muted small">
          Post update: Reddit later fixed wrong coordinates in the moderation rectangle rows, and added the
          high-resolution versions of the final image.
        </p>
      </section>
    </article>
  )
}
