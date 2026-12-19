import { useCallback, useSyncExternalStore } from 'react'

/**
 * Tiny keyed store: state that survives tab switches (tabs unmount) but resets on reload.
 * Use like useState: const [lang, setLang] = usePersistentState('patient.lang', 'en')
 */
const values = new Map<string, unknown>()
const listeners = new Map<string, Set<() => void>>()

type SetState<T> = (next: T | ((prev: T) => T)) => void

export function usePersistentState<T>(key: string, initial: T): [T, SetState<T>] {
  if (!values.has(key)) values.set(key, initial)

  const subscribe = useCallback(
    (cb: () => void) => {
      let set = listeners.get(key)
      if (!set) {
        set = new Set()
        listeners.set(key, set)
      }
      set.add(cb)
      return () => {
        set.delete(cb)
      }
    },
    [key],
  )

  const value = useSyncExternalStore(subscribe, () => values.get(key) as T)

  const setValue = useCallback<SetState<T>>(
    (next) => {
      const prev = values.get(key) as T
      const resolved = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
      if (Object.is(prev, resolved)) return
      values.set(key, resolved)
      listeners.get(key)?.forEach((l) => l())
    },
    [key],
  )

  return [value, setValue]
}
