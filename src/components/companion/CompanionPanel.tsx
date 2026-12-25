import { useEffect, useRef, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { Badge } from '../ui/Badge'
import { usePresence } from '../../hooks/usePresence'
import { Companion } from './Companion'
import { CompanionBubble } from './CompanionBubble'
import { COMPANION_MOOD_LABELS, type CompanionMood } from './moods'

export interface CompanionPrompt {
  id: string
  label: string
  message: string
  detail: string
  mood: CompanionMood
}

export interface CompanionPanelConfig {
  mood: CompanionMood
  message: string
  detail: string
  /** Context line shown inside the panel, e.g. "Today's check-in". */
  context: string
  prompts?: readonly CompanionPrompt[]
}

interface CompanionPanelProps {
  config: CompanionPanelConfig
  className?: string
}

const THINKING_DELAY = 650

/** Desktop right-rail companion panel with locally written preview prompts. */
export function CompanionPanel({ config, className }: CompanionPanelProps) {
  const [dismissed, setDismissed] = useState(false)
  const [activePromptId, setActivePromptId] = useState<string | null>(null)
  const [thinking, setThinking] = useState(false)
  const [response, setResponse] = useState<Omit<CompanionPrompt, 'id' | 'label'> | null>(null)
  const timerRef = useRef<number | undefined>(undefined)
  const { mounted, state } = usePresence(!dismissed, 180)

  useEffect(() => {
    return () => {
      if (timerRef.current !== undefined) window.clearTimeout(timerRef.current)
    }
  }, [])

  const handlePrompt = (prompt: CompanionPrompt) => {
    if (timerRef.current !== undefined) window.clearTimeout(timerRef.current)
    setActivePromptId(prompt.id)
    setResponse(null)
    setThinking(true)
    timerRef.current = window.setTimeout(() => {
      setThinking(false)
      setResponse({ message: prompt.message, detail: prompt.detail, mood: prompt.mood })
      timerRef.current = undefined
    }, THINKING_DELAY)
  }

  const displayMood: CompanionMood = dismissed ? 'idle' : thinking ? 'thinking' : (response?.mood ?? config.mood)
  const message = thinking ? 'Let me think about that for a moment…' : (response?.message ?? config.message)
  const detail = thinking ? undefined : (response?.detail ?? config.detail)
  const bubbleKey = thinking ? 'thinking' : (response ? (activePromptId ?? 'response') : 'default')

  return (
    <div className={['companion-panel', className ?? ''].filter(Boolean).join(' ')}>
      <div className="companion-panel__inner">
        <header className="companion-panel__header">
          <div className="companion-panel__identity">
            <p className="eyebrow">Your companion</p>
            <p className="companion-panel__name">Momo</p>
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
          <Companion mood={displayMood} size="xl" />
        </div>

        <div className="companion-panel__speech">
          {dismissed ? (
            <button
              type="button"
              className="companion-reopen"
              onClick={() => setDismissed(false)}
              aria-label="Show message from Momo"
            >
              <MessageCircle size={15} aria-hidden="true" />
              <span>Show Momo’s message</span>
            </button>
          ) : (
            mounted && (
              <div className="companion-moment__bubble" data-state={state}>
                <CompanionBubble
                  key={bubbleKey}
                  message={message}
                  detail={detail}
                  live
                  tail="none"
                  dismissLabel="Dismiss message from Momo"
                  onDismiss={() => setDismissed(true)}
                />
              </div>
            )
          )}
        </div>

        {!dismissed && config.prompts && config.prompts.length > 0 && (
          <div className="companion-panel__prompts">
            <p className="companion-panel__prompts-label">Try asking</p>
            <div className="companion-panel__chips">
              {config.prompts.map((prompt) => (
                <button
                  key={prompt.id}
                  type="button"
                  className="companion-chip"
                  aria-pressed={activePromptId === prompt.id && !thinking}
                  disabled={thinking}
                  onClick={() => handlePrompt(prompt)}
                >
                  {prompt.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <p className="companion-panel__footnote">
          Preview prompts use locally written responses. Real AI arrives in a later phase.
        </p>
      </div>
    </div>
  )
}
