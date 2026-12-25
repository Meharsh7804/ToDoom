import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { NAV_ITEMS } from '../../config/navigation'

/**
 * Mobile floating pill dock with five destinations and a sliding active pill.
 * Hidden at >=768px (tablet rail / desktop sidebar take over).
 */
export function FloatingDock() {
  const location = useLocation()
  const itemsRef = useRef<HTMLDivElement>(null)
  const [indicator, setIndicator] = useState<{ left: number; width: number } | null>(null)

  const activeIndex = Math.max(
    0,
    NAV_ITEMS.findIndex(
      (item) => location.pathname === item.to || location.pathname.startsWith(`${item.to}/`),
    ),
  )

  const measureRef = useRef<() => void>(() => {})

  useLayoutEffect(() => {
    const container = itemsRef.current
    if (!container) return

    const measure = () => {
      const item = container.querySelectorAll<HTMLElement>('.dock__item')[activeIndex]
      if (!item || item.offsetWidth === 0) return
      const next = { left: item.offsetLeft, width: item.offsetWidth }
      setIndicator((prev) => (prev && prev.left === next.left && prev.width === next.width ? prev : next))
    }
    measureRef.current = measure
    measure()
  }, [activeIndex, location.pathname])

  useEffect(() => {
    const container = itemsRef.current
    if (!container) return
    const observer = new ResizeObserver(() => measureRef.current())
    observer.observe(container)
    return () => observer.disconnect()
  }, [])

  return (
    <nav className="dock" aria-label="Primary">
      <div className="dock__items" ref={itemsRef}>
        {indicator && (
          <span
            className="dock__indicator"
            aria-hidden="true"
            style={{ width: `${indicator.width}px`, transform: `translateX(${indicator.left}px)` }}
          />
        )}
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          return (
            <NavLink
              key={item.to}
              to={item.to}
              aria-label={item.label}
              className={({ isActive }) => ['dock__item', isActive ? 'is-active' : ''].filter(Boolean).join(' ')}
            >
              {({ isActive }) => (
                <>
                  <span className="dock__icon">
                    <Icon size={20} strokeWidth={isActive ? 2.4 : 2} aria-hidden="true" />
                  </span>
                  <span className="dock__label">{item.shortLabel ?? item.label}</span>
                </>
              )}
            </NavLink>
          )
        })}
      </div>
    </nav>
  )
}
