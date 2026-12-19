import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { TabId } from '@/types'

export const TAB_IDS: TabId[] = ['board', 'decision-lab', 'pathway', 'handoff', 'patient', 'queue', 'model-card']

type NavState = { tab: TabId; focus: string | null }

type NavContextValue = NavState & {
  /** Switch tab, optionally focusing an item inside it (e.g. a pathway node). */
  navigate: (tab: TabId, focus?: string | null) => void
}

const NavContext = createContext<NavContextValue | null>(null)

/** Hash format: #tab or #tab/focus (e.g. #pathway/antiplatelet). Keeps tabs linkable. */
function parseHash(hash: string): NavState {
  const [rawTab, rawFocus] = hash.replace(/^#\/?/, '').split('/')
  const tab = (TAB_IDS as string[]).includes(rawTab) ? (rawTab as TabId) : 'board'
  return { tab, focus: rawFocus ? decodeURIComponent(rawFocus) : null }
}

export function NavigationProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<NavState>(() => parseHash(window.location.hash))

  useEffect(() => {
    const onHash = () => setState(parseHash(window.location.hash))
    window.addEventListener('hashchange', onHash)
    window.addEventListener('popstate', onHash)
    return () => {
      window.removeEventListener('hashchange', onHash)
      window.removeEventListener('popstate', onHash)
    }
  }, [])

  const navigate = useCallback((tab: TabId, focus: string | null = null) => {
    const hash = focus ? `#${tab}/${encodeURIComponent(focus)}` : `#${tab}`
    if (window.location.hash !== hash) window.history.pushState(null, '', hash)
    setState({ tab, focus })
  }, [])

  const value = useMemo(() => ({ ...state, navigate }), [state, navigate])
  return <NavContext.Provider value={value}>{children}</NavContext.Provider>
}

export function useNavigation(): NavContextValue {
  const ctx = useContext(NavContext)
  if (!ctx) throw new Error('useNavigation must be used inside NavigationProvider')
  return ctx
}
