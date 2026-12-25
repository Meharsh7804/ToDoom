import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { ButtonLink } from '../ui/Button'
import { Badge } from '../ui/Badge'
import { usePresence } from '../../hooks/usePresence'
import { Companion } from './Companion'
import { CompanionBubble } from './CompanionBubble'
import { COMPANION_MOOD_LABELS, type CompanionMood } from './moods'
import type { CompanionEventType } from '../../domain/companion/types'
import { usePreviewData } from '../../state/preview-data'
import { localDateKey } from '../../domain/habits/scheduling'

export interface CompanionPanelConfig {
  mood: CompanionMood
  message: string
  detail: string
  /** Context line shown inside the panel, e.g. "Today's check-in". */
  context: string
  eventTypes?: readonly CompanionEventType[]
}

interface CompanionPanelProps {
  config: CompanionPanelConfig
  className?: string
}

/** Desktop contextual companion panel; responses come from local activity events. */
export function CompanionPanel({ config, className }: CompanionPanelProps) {
  const [visibilityOverride, setVisibilityOverride] = useState<{ id: string; dismissed: boolean } | null>(null)
  const { companionProfile, companionInteractions, companionEvents, profile, todayKey, dismissCompanionInteraction, setError } = usePreviewData()
  const latestInteraction = companionInteractions.find((item) => {
    const event = companionEvents.find((candidate) => candidate.id === item.eventId)
    return localDateKey(new Date(item.createdAt), profile?.timezone) === todayKey &&
      (config.eventTypes === undefined || Boolean(event && config.eventTypes.includes(event.eventType)))
  })
  const interactionId = latestInteraction?.id ?? 'default'
  const dismissed = visibilityOverride?.id === interactionId
    ? visibilityOverride.dismissed
    : Boolean(latestInteraction?.dismissedAt)
  const { mounted, state } = usePresence(!dismissed, 180)
  const muted = companionProfile.interactionSettings.muted
  const displayMood: CompanionMood = muted || dismissed ? 'idle' : latestInteraction?.expression ?? config.mood
  const message = latestInteraction?.message ?? config.message
  const detail = latestInteraction ? undefined : config.detail

  if (!companionProfile.interactionSettings.enabled || !companionProfile.interactionSettings.contextualMessages) return null

  const dismiss = async () => {
    setVisibilityOverride({ id: interactionId, dismissed: true })
    if (latestInteraction) {
      try {
        await dismissCompanionInteraction(latestInteraction.id)
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : 'Could not save the dismissed message.')
      }
    }
  }

  return (
    <div className={['companion-panel', className ?? ''].filter(Boolean).join(' ')}>
      <div className="companion-panel__inner">
        <header className="companion-panel__header">
          <div className="companion-panel__identity">
            <p className="eyebrow">Your companion</p>
            <p className="companion-panel__name">{companionProfile.name}</p>
          </div>
          <Badge tone="accent" dot>
            {COMPANION_MOOD_LABELS[displayMood]}
          </Badge>
        </header>

        <div className="companion-panel__context">{config.context}</div>

        <div className="companion-panel__stage">
          <span className="companion-panel__orb" aria-hidden="true" />
          <span className="companion-panel__dot companion-panel__dot--one" aria-hidden="true" />
          <span className="companion-panel__dot companion-panel__dot--two" aria-hidden="true" />
          <span className="companion-panel__dot companion-panel__dot--three" aria-hidden="true" />
          <Companion
            mood={displayMood}
            size="xl"
            characterId={companionProfile.characterId}
            appearance={companionProfile.appearance}
            animated={companionProfile.interactionSettings.animationsEnabled}
            alt={`${companionProfile.name}, ${displayMood} companion`}
          />
        </div>

        <div className="companion-panel__speech">
          {muted ? null : dismissed ? (
            <button
              type="button"
              className="companion-reopen"
              onClick={() => setVisibilityOverride({ id: interactionId, dismissed: false })}
              aria-label={`Show message from ${companionProfile.name}`}
            >
              <MessageCircle size={15} aria-hidden="true" />
              <span>Show {companionProfile.name}’s message</span>
            </button>
          ) : (
            mounted && (
              <div className="companion-moment__bubble" data-state={state}>
                <CompanionBubble
                  message={message}
                  detail={detail}
                  live
                  tail="none"
                  dismissLabel={`Dismiss message from ${companionProfile.name}`}
                  onDismiss={() => void dismiss()}
                />
              </div>
            )
          )}
        </div>

        <div className="companion-panel__actions">
          <ButtonLink to="/companion" variant="soft" size="sm">Open Companion Studio</ButtonLink>
        </div>
        <p className="companion-panel__footnote">Responses are deterministic and processed locally from ToDoom activity.</p>
      </div>
    </div>
  )
}
