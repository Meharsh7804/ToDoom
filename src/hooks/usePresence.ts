import { useEffect, useState } from 'react'

export type PresenceState = 'open' | 'closed'

/**
 * Keeps an element mounted while its exit transition plays.
 * `state` is applied as `data-state` so CSS can animate between open/closed.
 *
 * - `mounted` becomes true on the same render that `open` flips true, and stays
 *   true after closing until the exit window has elapsed.
 * - `state` starts as 'closed' on open and flips to 'open' two frames later so
 *   the browser paints the closed styles first and the enter transition runs.
 */
export function usePresence(open: boolean, duration = 220): { mounted: boolean; state: PresenceState } {
  // `exited` flips true only once the exit window has fully elapsed; while it
  // is false the element lingers in the DOM so the exit transition can play.
  const [exited, setExited] = useState(!open)
  const [entered, setEntered] = useState(false)

  const mounted = open || !exited

  useEffect(() => {
    if (!open) return
    let raf = requestAnimationFrame(() => {
      // Clear any previous exit so the next close animates out again.
      setExited(false)
      raf = requestAnimationFrame(() => setEntered(true))
    })
    return () => cancelAnimationFrame(raf)
  }, [open])

  useEffect(() => {
    if (open || exited) return
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    const timer = window.setTimeout(
      () => {
        setEntered(false)
        setExited(true)
      },
      reduce ? 0 : duration,
    )
    return () => window.clearTimeout(timer)
  }, [open, exited, duration])

  const state: PresenceState = open && entered ? 'open' : 'closed'
  return { mounted, state }
}
