import type { Meta, Stats } from '../api'
import type { TimeZoneMode } from '../format'

export interface AboutProps {
  meta: Meta
  stats: Stats
  tz: TimeZoneMode
}

export const DATA_URL = 'https://placedata.reddit.com/data'
export const POST_URL = 'https://www.reddit.com/r/place/comments/txvk2d/rplace_datasets_april_fools_2022/'
export const POST_2017_URL = 'https://www.reddit.com/r/redditdata/comments/6640ru/place_datasets_april_fools_2017/'
export const EXAMPLE_ROW =
  '2022-04-03 17:38:22.252 UTC,yTrYCd4LUpBn4rIyNXkkW2+Fac5cQHK2lsDpNghkq0oPu9o//8oPZPlLM4CXQeEIId7l011MbHcAaLyqfhSRoA==,#FF3881,"0,0"'

// Values checked in the dataset (times in UTC).
export const LAST_COLORED_PIXEL = Date.UTC(2022, 3, 4, 22, 47, 40)
export const FIRST_PIXEL_AT_ORIGIN = Date.UTC(2022, 3, 1, 12, 46, 59)
export const MOD_RECTANGLE = { epoch: Date.UTC(2022, 3, 3, 23, 3, 29, 930), x: 316, y: 1786 }
export const PALETTE_STEPS = [16, 24, 32]
export const SHORT_GAPS = 10432

export function ExternalLink({ url, children }: { url: string; children: React.ReactNode }) {
  return (
    <a href={url} target="_blank" rel="noreferrer">
      {children}
    </a>
  )
}
