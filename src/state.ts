import { useEffect, useCallback, useReducer, useState } from 'react'
import { DEFAULTS, PALETTES } from './engine/geometry'
import type { Config, Change } from './types'

export function read(key: string, fallback: string) {
  try {
    return localStorage.getItem('mimo.' + key) ?? fallback
  } catch {
    return fallback
  }
}
export function write(key: string, value: string) {
  try {
    localStorage.setItem('mimo.' + key, value)
  } catch {
    /* Private browsing may disable storage. */
  }
}
export function usePreference(key: string, fallback: string) {
  const [pref, set] = useState(() => read(key, fallback))
  useEffect(() => write(key, pref), [key, pref])
  return [pref, set] as const
}

type History = { past: Config[]; current: Config; future: Config[]; group?: string }
type Action = 'undo' | 'redo' | { patch: Partial<Config>; group?: string }
function initial(): History {
  let current: Config = { ...DEFAULTS }
  try {
    const c = JSON.parse(read('character.v1', 'null'))
    if (c && PALETTES.includes(c.palette)) current = { ...current, ...c }
  } catch {
    /* Ignore a partially written preference. */
  }
  return { past: [], current, future: [] }
}
function reducer(state: History, action: Action): History {
  const { past, current, future } = state
  if (action === 'undo')
    return !past.length
      ? state
      : { past: past.slice(0, -1), current: past.at(-1)!, future: [current, ...future] }
  if (action === 'redo')
    return !future.length ? state : { past: [...past, current], current: future[0], future: future.slice(1) }
  const { patch, group } = action
  if (Object.entries(patch).every(([k, v]) => current[k as keyof Config] === v)) return state
  return {
    past: group && group === state.group ? past : [...past.slice(-79), current],
    current: { ...current, ...patch },
    future: [],
    group,
  }
}
export function useCharacter() {
  const [history, dispatch] = useReducer(reducer, undefined, initial)
  const change = useCallback<Change>((patch, group) => dispatch({ patch, group }), [])
  const undo = useCallback(() => dispatch('undo'), [])
  const redo = useCallback(() => dispatch('redo'), [])
  useEffect(() => write('character.v1', JSON.stringify(history.current)), [history.current])
  return {
    config: history.current,
    change,
    undo,
    redo,
    canUndo: !!history.past.length,
    canRedo: !!history.future.length,
  }
}
export const label = (name: string) => name.charAt(0).toUpperCase() + name.slice(1)
export const scrollToTop = () =>
  window.scrollTo({
    top: 0,
    behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
  })
