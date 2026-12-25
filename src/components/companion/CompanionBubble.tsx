import { useId, useState, type ReactNode } from 'react'
import { ChevronDown, X } from 'lucide-react'
import { IconButton } from '../ui/IconButton'

interface CompanionBubbleProps {
  message: ReactNode
  detail?: ReactNode
  expandLabel?: string
  collapseLabel?: string
  defaultExpanded?: boolean
  onDismiss?: () => void
  dismissLabel?: string
  /** Which corner gets the speech "notch". */
  tail?: 'left' | 'none'
  /** Announce message changes to assistive technology (companion panel). */
  live?: boolean
  footer?: ReactNode
  className?: string
}

export function CompanionBubble({
  message,
  detail,
  expandLabel = 'Tell me more',
  collapseLabel = 'Show less',
  defaultExpanded = false,
  onDismiss,
  dismissLabel = 'Dismiss message',
  tail = 'left',
  live = false,
  footer,
  className,
}: CompanionBubbleProps) {
  const [expanded, setExpanded] = useState(defaultExpanded)
  const detailId = useId()

  return (
    <div
      className={['companion-bubble', className ?? ''].filter(Boolean).join(' ')}
      data-tail={tail}
      data-expanded={expanded ? 'true' : 'false'}
    >
      <div className="companion-bubble__top">
        <p className="companion-bubble__message" aria-live={live ? 'polite' : undefined}>
          {message}
        </p>
        {onDismiss && (
          <IconButton
            label={dismissLabel}
            icon={<X size={15} />}
            variant="ghost"
            size="sm"
            className="companion-bubble__dismiss"
            onClick={onDismiss}
          />
        )}
      </div>

      {detail && (
        <>
          <div className="companion-bubble__expand" id={detailId} aria-hidden={!expanded}>
            <div className="companion-bubble__expand-inner">
              <p className="companion-bubble__detail">{detail}</p>
            </div>
          </div>
          <button
            type="button"
            className="companion-bubble__toggle"
            aria-expanded={expanded}
            aria-controls={detailId}
            onClick={() => setExpanded((value) => !value)}
          >
            <span>{expanded ? collapseLabel : expandLabel}</span>
            <ChevronDown size={14} aria-hidden="true" className="companion-bubble__chevron" />
          </button>
        </>
      )}

      {footer && <div className="companion-bubble__footer">{footer}</div>}
    </div>
  )
}
