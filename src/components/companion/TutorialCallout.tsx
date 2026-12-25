import { useEffect, useState } from 'react'
import { ArrowRight, X } from 'lucide-react'
import { Button } from '../ui/Button'
import { Card } from '../ui/Card'
import { COMPANION_TUTORIALS } from '../../domain/companion/tutorials'
import { usePreviewData } from '../../state/preview-data'

export function TutorialCallout({ tutorialId }: { tutorialId: string }) {
  const { companionProfile, companionTutorials, saveCompanionTutorial, setError } = usePreviewData()
  const tutorial = COMPANION_TUTORIALS.find((item) => item.id === tutorialId)
  const record = companionTutorials.find((item) => item.tutorialId === tutorialId)
  const [stepIndex, setStepIndex] = useState(0)
  const step = tutorial?.steps[stepIndex]
  const visible = Boolean(
    tutorial &&
    !record &&
    companionProfile.interactionSettings.enabled &&
    companionProfile.interactionSettings.tutorialsEnabled,
  )

  useEffect(() => {
    if (!visible || !step) return
    const target = document.querySelector<HTMLElement>(step.target)
    target?.setAttribute('data-tutorial-highlight', 'true')
    return () => target?.removeAttribute('data-tutorial-highlight')
  }, [step, visible])

  if (!visible || !tutorial || !step) return null

  const saveStatus = async (status: 'completed' | 'dismissed') => {
    try {
      await saveCompanionTutorial(tutorialId, status)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your guide progress.')
    }
  }

  return (
    <Card radius="lg" padding="md" className="tutorial-callout" role="region" aria-label="Companion guide">
      <div className="tutorial-callout__top">
        <div>
          <p className="eyebrow">{tutorial.title} · Step {stepIndex + 1} of {tutorial.steps.length}</p>
          <h2>{step.title}</h2>
        </div>
        <button type="button" className="tutorial-callout__dismiss" aria-label="Skip this guide" onClick={() => void saveStatus('dismissed')}>
          <X size={16} />
        </button>
      </div>
      <p>{step.body}</p>
      <div className="tutorial-callout__actions">
        <Button variant="ghost" size="sm" onClick={() => void saveStatus('dismissed')}>Skip guide</Button>
        <Button
          variant="soft"
          size="sm"
          iconRight={<ArrowRight size={14} />}
          onClick={() => {
            if (stepIndex + 1 === tutorial.steps.length) void saveStatus('completed')
            else setStepIndex((current) => current + 1)
          }}
        >
          {stepIndex + 1 === tutorial.steps.length ? 'Finish guide' : 'Next'}
        </Button>
      </div>
    </Card>
  )
}
