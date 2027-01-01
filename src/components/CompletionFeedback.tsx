import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Check, X } from 'lucide-react'

export function CompletionFeedback({
  completed,
  fallback,
  size = 14,
}: {
  completed: boolean
  fallback?: ReactNode
  size?: number
}) {
  const previousCompleted = useRef(completed)
  const [showUndo, setShowUndo] = useState(false)

  useEffect(() => {
    if (previousCompleted.current && !completed) {
      setShowUndo(true)
      const timer = window.setTimeout(() => setShowUndo(false), 550)
      previousCompleted.current = completed
      return () => window.clearTimeout(timer)
    }
    previousCompleted.current = completed
    setShowUndo(false)
  }, [completed])

  if (completed) return <Check size={size} className="completion-mark completion-mark-check" strokeWidth={2.5} />
  if (showUndo) return <X size={size} className="completion-mark completion-mark-undo" strokeWidth={2.4} />
  return fallback ?? null
}
