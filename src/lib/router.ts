import { useEffect, useState } from 'react'
import type { RouteState } from '../types/music'

export function parseHash(hash: string): RouteState {
  const clean = hash.replace(/^#/, '') || '/'
  const parts = clean.split('/').filter(Boolean)
  if (parts[0] === 'import') return { page: 'import' }
  if (parts[0] === 'discover') return { page: 'discover' }
  if (parts[0] === 'offline') return { page: 'offline' }
  if (parts[0] === 'playlist' && parts[1]) return { page: 'playlist', playlistId: decodeURIComponent(parts[1]) }
  return { page: 'home' }
}

export function useHashRoute(): RouteState {
  const [route, setRoute] = useState<RouteState>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo({ top: 0 })
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export function go(hash: string) {
  if (window.location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  } else {
    window.location.hash = hash
  }
}
