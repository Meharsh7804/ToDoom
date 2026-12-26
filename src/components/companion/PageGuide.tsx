import { Button } from '../ui/Button'
import { COMPANION_TUTORIALS } from '../../domain/companion/tutorials'
import { usePreviewData } from '../../state/preview-data'

/**
 * Optional first-visit guide shown as plain page-level reference text.
 * It is not a companion bubble, carries no mascot and disappears once read.
 */
export function PageGuide({ tutorialId }: { tutorialId: string }) {
  const { companionProfile, companionTutorials, saveCompanionTutorial, setError } = usePreviewData()
  const tutorial = COMPANION_TUTORIALS.find((item) => item.id === tutorialId)
  const record = companionTutorials.find((item) => item.tutorialId === tutorialId)

  if (
    !tutorial ||
    record ||
    !companionProfile.interactionSettings.enabled ||
    !companionProfile.interactionSettings.tutorialsEnabled
  ) {
    return null
  }

  const saveStatus = async (status: 'completed' | 'dismissed') => {
    try {
      await saveCompanionTutorial(tutorialId, status)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your guide progress.')
    }
  }

  return (
    <aside className="page-guide" aria-label={tutorial.title}>
      <div className="page-guide__head">
        <p className="eyebrow">{tutorial.title}</p>
        <button type="button" className="page-guide__dismiss" onClick={() => void saveStatus('dismissed')}>
          Dismiss
        </button>
      </div>
      <ul className="page-guide__list">
        {tutorial.steps.map((step) => (
          <li key={step.title}>
            <strong>{step.title}</strong>
            <span>{step.body}</span>
          </li>
        ))}
      </ul>
      <Button variant="soft" size="sm" onClick={() => void saveStatus('completed')}>
        Got it
      </Button>
    </aside>
  )
}
