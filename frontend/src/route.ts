import { useSyncExternalStore } from 'react'

export type View = 'timelapse' | 'stats' | 'about'

export interface Route {
  view: View
  params: URLSearchParams
}

// Routes live in the hash (#/stats, #/timelapse?t=…&x=…&y=…) so links can target a moment and a pixel.
function parse(hash: string): Route {
  const [path, query = ''] = hash.replace(/^#\/?/, '').split('?')
  const view: View = path === 'stats' || path === 'about' ? path : 'timelapse'
  return { view, params: new URLSearchParams(query) }
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener('hashchange', onChange)
  return () => window.removeEventListener('hashchange', onChange)
}

export function useRoute(): Route {
  const hash = useSyncExternalStore(subscribe, () => window.location.hash)
  return parse(hash)
}

export function href(view: View, params?: Record<string, number | string>): string {
  const query = params ? `?${new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)]))}` : ''
  return `#/${view}${query}`
}

export function navigate(view: View, params?: Record<string, number | string>): void {
  window.location.hash = href(view, params)
}
