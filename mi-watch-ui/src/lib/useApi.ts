import { useEffect, useState, useSyncExternalStore } from 'react'

type Entry = { promise: Promise<unknown>; status: 'pending' | 'success' | 'error'; data?: unknown; error?: unknown }

/** Module-level cache so revisiting a tab is instant (each key is fetched once until invalidated). */
const cache = new Map<string, Entry>()

/** Bumped by invalidate(); components subscribed through useApi refetch their (now missing) keys. */
let version = 0
const listeners = new Set<() => void>()
const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

/** Drop cached responses so mounted components refetch, e.g. after the record changes. */
export function invalidate(keys: string[]): void {
  for (const k of keys) cache.delete(k)
  version++
  listeners.forEach((fn) => fn())
}

function load<T>(key: string, fetcher: () => Promise<T>): Entry {
  let entry = cache.get(key)
  if (!entry) {
    const created: Entry = { promise: fetcher(), status: 'pending' }
    created.promise.then(
      (data) => {
        created.status = 'success'
        created.data = data
      },
      (error) => {
        created.status = 'error'
        created.error = error
        cache.delete(key) // allow a retry on next mount
      },
    )
    cache.set(key, created)
    entry = created
  }
  return entry
}

export type ApiState<T> = { data: T | undefined; error: unknown; loading: boolean }

/**
 * Fetch through api/client.ts with caching by key. Include every parameter in the key,
 * e.g. useApi(`patientView:${lang}`, () => getPatientView(lang)).
 * After invalidate(), the previous data stays on screen until the refetch resolves.
 */
export function useApi<T>(key: string, fetcher: () => Promise<T>): ApiState<T> {
  const v = useSyncExternalStore(subscribe, () => version)
  const [state, setState] = useState<ApiState<T>>(() => {
    const hit = cache.get(key)
    return hit?.status === 'success'
      ? { data: hit.data as T, error: undefined, loading: false }
      : { data: undefined, error: undefined, loading: true }
  })

  useEffect(() => {
    let alive = true
    const entry = load(key, fetcher)
    if (entry.status === 'success') {
      setState({ data: entry.data as T, error: undefined, loading: false })
      return
    }
    setState((s) => (s.loading ? s : { ...s, loading: true }))
    entry.promise.then(
      (data) => alive && setState({ data: data as T, error: undefined, loading: false }),
      (error) => alive && setState((s) => ({ data: s.data, error, loading: false })),
    )
    return () => {
      alive = false
    }
    // The key (plus the invalidation version) fully describes the request; the fetcher's identity is ignored.
  }, [key, v])

  return state
}
