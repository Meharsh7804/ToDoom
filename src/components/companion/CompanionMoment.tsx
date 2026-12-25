import { useState, type ReactNode } from 'react'
import { MessageCircle } from 'lucide-react'
import { usePresence } from '../../hooks/usePresence'
import { Companion, type CompanionSize } from './Companion'
import { CompanionBubble } from './CompanionBubble'
import type { CompanionMood } from './moods'
import type { CompanionEventType } from '../../domain/companion/types'
import { usePreviewData } from '../../state/preview-data'
import { localDateKey } from '../../domain/habits/scheduling'

interface CompanionMomentProps {
  mood?: CompanionMood
  message: string
  detail?: string
  expandLabel?: string
  collapseLabel?: string
  companionSize?: CompanionSize
  eventTypes?: readonly CompanionEventType[]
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
  eventTypes,
  layout = 'row',
  bubbleFooter,
  dismissLabel = 'Dismiss message from Momo',
  reopenLabel = 'Show Momo’s tip',
  className,
}: CompanionMomentProps) {
  const [visibilityOverride, setVisibilityOverride] = useState<{ id: string; dismissed: boolean } | null>(null)
  const {
    companionProfile,
    companionInteractions,
    companionEvents,
    profile,
    todayKey,
    dismissCompanionInteraction,
    setError,
  } = usePreviewData()
  const latestInteraction = companionInteractions.find((item) => {
    const event = companionEvents.find((candidate) => candidate.id === item.eventId)
    return localDateKey(new Date(item.createdAt), profile?.timezone) === todayKey &&
      (eventTypes === undefined || Boolean(event && eventTypes.includes(event.eventType)))
  })
  const interactionId = latestInteraction?.id ?? 'default'
  const dismissed = visibilityOverride?.id === interactionId
    ? visibilityOverride.dismissed
    : Boolean(latestInteraction?.dismissedAt)
  const { mounted, state } = usePresence(!dismissed, 180)
  const muted = companionProfile.interactionSettings.muted
  const messageText = latestInteraction?.message ?? message
  const displayMood = muted ? 'idle' : latestInteraction?.expression ?? mood
  const dismissCurrent = async () => {
    setVisibilityOverride({ id: interactionId, dismissed: true })
    if (latestInteraction) {
      try {
        await dismissCompanionInteraction(latestInteraction.id)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not save the dismissed message.')
      }
    }
  }

  if (!companionProfile.interactionSettings.enabled || !companionProfile.interactionSettings.contextualMessages) return null

  return (
    <div
      className={['companion-moment', `companion-moment--${layout}`, className ?? ''].filter(Boolean).join(' ')}
      data-dismissed={dismissed ? 'true' : 'false'}
    >
      <div className="companion-moment__mascot">
        <Companion
          mood={dismissed ? 'idle' : displayMood}
          size={companionSize}
          characterId={companionProfile.characterId}
          appearance={companionProfile.appearance}
          animated={companionProfile.interactionSettings.animationsEnabled}
          alt={`${companionProfile.name}, ${displayMood} companion`}
        />
      </div>

      {muted ? null : dismissed ? (
        <button
          type="button"
          className="companion-reopen"
          onClick={() => setVisibilityOverride({ id: interactionId, dismissed: false })}
          aria-label={`Show ${companionProfile.name}’s message`}
        >
          <MessageCircle size={15} aria-hidden="true" />
          <span>{reopenLabel.replace('Momo', companionProfile.name)}</span>
        </button>
      ) : (
        mounted && (
          <div className="companion-moment__bubble" data-state={state}>
            <CompanionBubble
              message={messageText}
              detail={latestInteraction ? undefined : detail}
              expandLabel={expandLabel}
              collapseLabel={collapseLabel}
              onDismiss={() => void dismissCurrent()}
              dismissLabel={dismissLabel.replace('Momo', companionProfile.name)}
              footer={bubbleFooter}
              tail="left"
            />
          </div>
        )
      )}
    </div>
  )
}
