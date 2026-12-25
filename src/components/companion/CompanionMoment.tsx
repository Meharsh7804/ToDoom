import { useState, type ReactNode } from 'react'
import { MessageCircle } from 'lucide-react'
import { usePresence } from '../../hooks/usePresence'
import { Companion, type CompanionSize } from './Companion'
import { CompanionBubble } from './CompanionBubble'
import type { CompanionMood } from './moods'

interface CompanionMomentProps {
  mood?: CompanionMood
  message: string
  detail?: string
  expandLabel?: string
  collapseLabel?: string
  companionSize?: CompanionSize
  /** `row` sits the mascot beside the bubble; `stacked` centres it above. */
  layout?: 'row' | 'stacked'
  bubbleFooter?: ReactNode
  dismissLabel?: string
  reopenLabel?: string
  className?: string
}

/**
 * A contextual companion moment: Momo plus one dismissible, expandable note.
 * Parents decide where it appears, so the companion meets the user at the
 * moment that matters (greeting, habit guidance, insights, celebration…).
 */
export function CompanionMoment({
  mood = 'happy',
  message,
  detail,
  expandLabel,
  collapseLabel,
  companionSize = 'md',
  layout = 'row',
  bubbleFooter,
  dismissLabel = 'Dismiss message from Momo',
  reopenLabel = 'Show Momo’s tip',
  className,
}: CompanionMomentProps) {
  const [dismissed, setDismissed] = useState(false)
  const { mounted, state } = usePresence(!dismissed, 180)

  return (
    <div
      className={['companion-moment', `companion-moment--${layout}`, className ?? ''].filter(Boolean).join(' ')}
      data-dismissed={dismissed ? 'true' : 'false'}
    >
      <div className="companion-moment__mascot">
        <Companion mood={dismissed ? 'idle' : mood} size={companionSize} />
      </div>

      {dismissed ? (
        <button
          type="button"
          className="companion-reopen"
          onClick={() => setDismissed(false)}
          aria-label={reopenLabel}
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span>{reopenLabel}</span>
        </button>
      ) : (
        mounted && (
          <div className="companion-moment__bubble" data-state={state}>
            <CompanionBubble
              message={message}
              detail={detail}
              expandLabel={expandLabel}
              collapseLabel={collapseLabel}
              onDismiss={() => setDismissed(true)}
              dismissLabel={dismissLabel}
              footer={bubbleFooter}
              tail="left"
            />
          </div>
        )
      )}
    </div>
  )
}
