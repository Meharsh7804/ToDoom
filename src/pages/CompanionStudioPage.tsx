import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, RotateCcw, ShieldCheck, Trash2 } from 'lucide-react'
import { Button } from '../components/ui/Button'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'
import { Companion } from '../components/companion/Companion'
import { PageCompanion, type CompanionReactionRequest } from '../components/companion/PageCompanion'
import { COMPANION_CHARACTERS_CATALOG, COMPANION_PALETTES, PERSONALITY_PRESETS } from '../domain/companion/catalog'
import { COLLECTIBLES } from '../domain/progression/catalog'
import {
  PERSONALITY_POSES,
  STUDIO_DEMOS,
  createStudioChangeReaction,
  createStudioDemoReaction,
  personalityReaction,
  type CompanionPose,
  type CompanionReaction,
  type StudioChangeKind,
} from '../domain/companion/behaviour'
import { COMPANION_TUTORIALS } from '../domain/companion/tutorials'
import type {
  CompanionAppearance,
  CompanionBackground,
  CompanionCharacterCategory,
  CompanionProfile,
  CompanionPersonalityPreset,
} from '../domain/companion/types'
import { usePreviewData } from '../state/preview-data'
import { ConfirmSheet } from '../components/ui/ConfirmSheet'
import './companion-studio.css'

type StudioTab = 'character' | 'personality' | 'memory' | 'settings' | 'tutorials'
const TABS: readonly { id: StudioTab; label: string }[] = [
  { id: 'character', label: 'Character' },
  { id: 'personality', label: 'Personality' },
  { id: 'memory', label: 'Memory' },
  { id: 'settings', label: 'Settings' },
  { id: 'tutorials', label: 'Guides' },
]

const BACKGROUNDS: readonly { value: CompanionBackground; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'garden', label: 'Garden' },
  { value: 'dusk', label: 'Dusk' },
  { value: 'orbit', label: 'Orbit' },
]

function OptionGroup<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string
  value: T
  options: readonly { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <fieldset className="companion-studio__field">
      <legend>{label}</legend>
      <div className="companion-studio__options">
        {options.map((option) => (
          <button
            type="button"
            key={option.value}
            className="companion-studio__option"
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
          >
            {value === option.value && <Check size={14} aria-hidden="true" />}
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="companion-studio__toggle">
      <span><strong>{label}</strong><small>{description}</small></span>
      <input type="checkbox" checked={checked} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

export function CompanionStudioPage() {
  const {
    ready,
    companionProfile,
    companionMemories,
    companionInteractions,
    companionTutorials,
    userUnlocks,
    updateCompanionProfile,
    resetCompanion,
    deleteCompanionMemory,
    clearCompanionMemory,
    clearCompanionHistory,
    resetCompanionTutorials,
    deleteCompanionTutorial,
    setError,
  } = usePreviewData()
  const [tab, setTab] = useState<StudioTab>('character')
  const [category, setCategory] = useState<'all' | CompanionCharacterCategory>('all')
  const [draftState, setDraftState] = useState<{ baseUpdatedAt: string; value: CompanionProfile } | null>(null)
  const [savedMessage, setSavedMessage] = useState('')
  const [pendingConfirm, setPendingConfirm] = useState<{ title: string; message: string; confirmLabel: string; action: () => Promise<void> } | null>(null)
  const [reactionRequest, setReactionRequest] = useState<CompanionReactionRequest | null>(null)
  const reactionNonce = useRef(0)

  const draft = draftState?.baseUpdatedAt === companionProfile.updatedAt ? draftState.value : companionProfile
  const dirty = JSON.stringify(draft) !== JSON.stringify(companionProfile)
  const setDraft = (next: CompanionProfile) => {
    setDraftState({ baseUpdatedAt: companionProfile.updatedAt, value: next })
    setSavedMessage('')
  }
  const requestReaction = (reaction: CompanionReaction) => {
    reactionNonce.current += 1
    setReactionRequest({ reaction, nonce: reactionNonce.current, force: true })
  }
  const reactToChange = (kind: StudioChangeKind) => {
    requestReaction(createStudioChangeReaction(kind, reactionNonce.current + 1))
  }
  const previewDemo = (id: string, pose: CompanionPose) => {
    requestReaction(createStudioDemoReaction(id, pose, reactionNonce.current + 1))
  }
  const runCompanionAction = async (action: () => Promise<void>, fallback: string) => {
    try {
      await action()
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : fallback)
    }
  }
  const updateAppearance = (appearance: Partial<CompanionAppearance>, reactionKind: StudioChangeKind = 'appearance') => {
    setDraft({ ...draft, appearance: { ...draft.appearance, ...appearance } })
    reactToChange(reactionKind)
  }
  const saveDraft = async () => {
    try {
      await updateCompanionProfile({
        characterId: draft.characterId,
        name: draft.name.trim() || 'Companion',
        appearance: draft.appearance,
        personalityPreset: draft.personalityPreset,
        personalitySettings: draft.personalitySettings,
        interactionSettings: draft.interactionSettings,
        evolution: draft.evolution,
      })
      setSavedMessage('Your companion’s changes are saved on this device.')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your companion settings.')
    }
  }
  const resetProfile = () => {
    setPendingConfirm({
      title: 'Reset companion?',
      message: 'Name, character, appearance and settings return to defaults. Memories and history stay.',
      confirmLabel: 'Reset',
      action: async () => {
        await resetCompanion()
        setDraftState(null)
        setSavedMessage('Companion settings reset. Memory and history kept.')
      },
    })
  }
  const visibleCharacters = COMPANION_CHARACTERS_CATALOG.filter((character) => category === 'all' || character.category === category)
  const baseAccessories = COMPANION_CHARACTERS_CATALOG.find((item) => item.id === draft.characterId)?.accessories ?? []
  const unlockedAccessories = userUnlocks.flatMap((unlock) => {
    const reward = COLLECTIBLES.find((item) => item.id === unlock.rewardId)
    return reward?.category === 'companion-accessory' && reward.companionAccessory
      ? [reward.companionAccessory]
      : []
  })
  const accessoryOptions = [...new Set([...baseAccessories, ...unlockedAccessories])]

  if (!ready) {
    return <div className="page"><Card padding="lg"><p role="status">Opening your companion studio…</p></Card></div>
  }

  return (
    <div className="page companion-studio">
      <header className="page-head companion-studio__head">
        <div>
          <p className="eyebrow">Companion Studio · private and local</p>
          <h1 className="page-title">Meet your companion.</h1>
          <p className="page-description m-hide">Your character, your style — responding to activity you record.</p>
        </div>
        <div className="companion-studio__head-actions">
          <Badge tone="info" icon={<ShieldCheck size={13} />}>No remote AI</Badge>
          <Link to="/profile" className="text-link">Profile & privacy</Link>
        </div>
      </header>

      <div className="companion-studio__workspace">
        <Card radius="lg" padding="lg" className="companion-studio__preview">
          <div className={`companion-studio__scene companion-studio__scene--${draft.appearance.background}`}>
            <PageCompanion
              page="companion"
              profileOverride={draft}
              poseOverride={PERSONALITY_POSES[draft.personalityPreset]}
              reactionRequest={reactionRequest}
              welcome
              alwaysVisible
              watchEvents={false}
              size="xl"
            />
          </div>
          <div className="companion-studio__preview-name">
            <h2>{draft.name.trim() || 'Your companion'}</h2>
          </div>
          <div className="companion-studio__demos" role="group" aria-label="Preview poses">
            {STUDIO_DEMOS.map((demo) => (
              <button
                type="button"
                key={demo.id}
                className="companion-studio__demo"
                onClick={() => previewDemo(demo.id, demo.pose)}
              >
                {demo.label}
              </button>
            ))}
          </div>
          <p className="companion-studio__privacy">Preview changes stay on this screen until you save.</p>
        </Card>

        <section className="companion-studio__content">
          <div className="companion-studio__tabs" role="tablist" aria-label="Companion Studio">
            {TABS.map((item) => (
              <button
                type="button"
                key={item.id}
                role="tab"
                aria-selected={tab === item.id}
                aria-controls="companion-studio-panel"
                onClick={() => setTab(item.id)}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div id="companion-studio-panel" role="tabpanel" className="companion-studio__panel">
            {tab === 'character' && (
              <div className="companion-studio__section">
                <div className="companion-studio__section-head">
                  <div><p className="eyebrow">Choose a character</p><h2>Your look, your choice</h2></div>
                  <div className="companion-studio__filters" aria-label="Character category">
                    {(['all', 'cute', 'cool'] as const).map((item) => (
                      <button type="button" key={item} aria-pressed={category === item} onClick={() => setCategory(item)}>
                        {item === 'all' ? 'All' : item}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="companion-studio__gallery">
                  {visibleCharacters.map((character) => (
                    <button
                      type="button"
                      key={character.id}
                      className="companion-studio__character-card"
                      aria-pressed={draft.characterId === character.id}
                      onClick={() => {
                        setDraft({ ...draft, characterId: character.id, appearance: character.appearance })
                        reactToChange('character')
                      }}
                    >
                      <Companion
                        characterId={character.id}
                        appearance={character.appearance}
                        mood={draft.characterId === character.id ? PERSONALITY_POSES[draft.personalityPreset].mood : 'idle'}
                        size="md"
                        animated={draft.interactionSettings.animationsEnabled}
                        alt=""
                      />
                      <strong>{character.name}</strong>
                      <small>{character.description}</small>
                    </button>
                  ))}
                </div>

                <div className="companion-studio__form-grid">
                  <label className="companion-studio__field">
                    <span>Companion name</span>
                    <input
                      maxLength={24}
                      value={draft.name}
                      onChange={(event) => setDraft({ ...draft, name: event.target.value })}
                      onBlur={() => {
                        if (draft.name !== companionProfile.name) reactToChange('name')
                      }}
                    />
                  </label>
                  <label className="companion-studio__field">
                    <span>Eye style</span>
                    <select value={draft.appearance.eyeStyle} onChange={(event) => updateAppearance({ eyeStyle: event.target.value as CompanionAppearance['eyeStyle'] })}>
                      <option value="soft">Soft</option><option value="bright">Bright</option><option value="focused">Focused</option>
                    </select>
                  </label>
                </div>
                <div className="companion-studio__form-grid">
                  <fieldset className="companion-studio__field">
                    <legend>Body colour</legend>
                    <div className="companion-studio__swatches">
                      {COMPANION_PALETTES.map((palette) => (
                        <button
                          type="button"
                          key={palette.name}
                          aria-label={`${palette.name} body colour`}
                          aria-pressed={draft.appearance.bodyColor === palette.body}
                          style={{ backgroundColor: palette.body }}
                          onClick={() => updateAppearance({ bodyColor: palette.body, accentColor: palette.accent })}
                        />
                      ))}
                    </div>
                  </fieldset>
                  <label className="companion-studio__field">
                    <span>Accessory</span>
                    <select value={draft.appearance.accessory} onChange={(event) => updateAppearance({ accessory: event.target.value as CompanionAppearance['accessory'] }, 'accessory')}>
                      {accessoryOptions.map((accessory) =>
                        <option key={accessory} value={accessory}>{accessory.replace('-', ' ')}</option>,
                      )}
                    </select>
                  </label>
                </div>
                <OptionGroup
                  label="Environment"
                  value={draft.appearance.background}
                  options={BACKGROUNDS}
                  onChange={(background) => updateAppearance({ background }, 'environment')}
                />
              </div>
            )}

            {tab === 'personality' && (
              <div className="companion-studio__section">
                <div><p className="eyebrow">Personality</p><h2>How should {draft.name.trim() || 'your companion'} come across?</h2><p className="form-hint">Each style changes how your companion moves and reacts. Everything stays local.</p></div>
                <div className="companion-studio__personality-grid">
                  {(Object.entries(PERSONALITY_PRESETS) as [CompanionPersonalityPreset, (typeof PERSONALITY_PRESETS)[CompanionPersonalityPreset]][]).map(([id, preset]) => (
                    <button
                      type="button"
                      key={id}
                      className="companion-studio__personality-card"
                      aria-pressed={draft.personalityPreset === id}
                      onClick={() => {
                        setDraft({ ...draft, personalityPreset: id, personalitySettings: { ...preset.settings } })
                        requestReaction(personalityReaction(id))
                      }}
                    >
                      <strong>{preset.label}</strong><span>{preset.description}</span>
                    </button>
                  ))}
                </div>
                <div className="companion-studio__form-grid">
                  <label className="companion-studio__field"><span>Humour</span><select value={draft.personalitySettings.humor} onChange={(event) => setDraft({ ...draft, personalitySettings: { ...draft.personalitySettings, humor: event.target.value as CompanionProfile['personalitySettings']['humor'] } })}><option value="none">None</option><option value="occasional">Occasional</option><option value="frequent">Frequent</option></select></label>
                  <label className="companion-studio__field"><span>Encouragement</span><select value={draft.personalitySettings.encouragement} onChange={(event) => setDraft({ ...draft, personalitySettings: { ...draft.personalitySettings, encouragement: event.target.value as CompanionProfile['personalitySettings']['encouragement'] } })}><option value="subtle">Subtle</option><option value="balanced">Balanced</option><option value="expressive">Expressive</option></select></label>
                  <label className="companion-studio__field"><span>Celebration intensity</span><select value={draft.personalitySettings.celebration ?? draft.personalitySettings.encouragement} onChange={(event) => setDraft({ ...draft, personalitySettings: { ...draft.personalitySettings, celebration: event.target.value as NonNullable<CompanionProfile['personalitySettings']['celebration']> } })}><option value="subtle">Subtle</option><option value="balanced">Balanced</option><option value="expressive">Expressive</option></select></label>
                  <label className="companion-studio__field"><span>Reminder style</span><select value={draft.personalitySettings.reminders} onChange={(event) => setDraft({ ...draft, personalitySettings: { ...draft.personalitySettings, reminders: event.target.value as CompanionProfile['personalitySettings']['reminders'] } })}><option value="gentle">Gentle</option><option value="direct">Direct</option><option value="strict">Strict</option></select></label>
                  <label className="companion-studio__field"><span>Expression detail</span><select value={draft.personalitySettings.communication} onChange={(event) => setDraft({ ...draft, personalitySettings: { ...draft.personalitySettings, communication: event.target.value as CompanionProfile['personalitySettings']['communication'] } })}><option value="short">Short</option><option value="balanced">Balanced</option><option value="detailed">Detailed</option></select></label>
                </div>
              </div>
            )}

            {tab === 'memory' && (
              <div className="companion-studio__section">
                <div className="companion-studio__section-head">
                  <div><p className="eyebrow">Local memory</p><h2>What {draft.name.trim() || 'your companion'} remembers</h2></div>
                  <Button variant="ghost" size="sm" onClick={() => setPendingConfirm({
                    title: 'Clear memories?',
                    message: 'Saved companion memories will be removed. Habits and progress are untouched.',
                    confirmLabel: 'Clear memories',
                    action: () => runCompanionAction(clearCompanionMemory, 'Could not clear companion memories.'),
                  })}>Clear memories</Button>
                </div>
                <p className="form-hint">Memory uses selected routine context and milestones only. Journal text is never collected or analyzed.</p>
                {companionMemories.length ? (
                  <ul className="companion-studio__memory-list">
                    {companionMemories.map((memory) => (
                      <li key={memory.id}>
                        <div><Badge tone="neutral">{memory.category.replace('-', ' ')}</Badge><strong>{memory.value}</strong><small>{memory.key.replace('-', ' ')} · {new Date(memory.createdAt).toLocaleDateString()}</small></div>
                        <button type="button" aria-label={`Delete memory: ${memory.value}`} onClick={() => void runCompanionAction(() => deleteCompanionMemory(memory.id), 'Could not delete this memory.')}><Trash2 size={16} /></button>
                      </li>
                    ))}
                  </ul>
                ) : <Card padding="lg" className="companion-studio__empty"><h3>No saved memories yet</h3><p>Real milestones and chosen routines may appear here when memory is enabled.</p></Card>}
                <div className="companion-studio__history">
                  <div><strong>Local activity</strong><span>{companionInteractions.length} saved locally</span></div>
                  <Button variant="secondary" size="sm" onClick={() => setPendingConfirm({
                    title: 'Clear local history?',
                    message: 'Stored companion activity will be removed. Saved memories remain.',
                    confirmLabel: 'Clear history',
                    action: () => runCompanionAction(clearCompanionHistory, 'Could not clear companion history.'),
                  })}>Clear local history</Button>
                </div>
              </div>
            )}

            {tab === 'settings' && (
              <div className="companion-studio__section">
                <div><p className="eyebrow">Your boundaries</p><h2>Keep the companion on your terms</h2></div>
                <ToggleRow label="Enable companion" description="Hide companion placements when turned off." checked={draft.interactionSettings.enabled} onChange={(enabled) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, enabled } })} />
                <ToggleRow label="Mute reactions" description="Keep your character visible, but stop unsolicited reactions." checked={draft.interactionSettings.muted} onChange={(muted) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, muted } })} />
                <ToggleRow label="Contextual poses" description="Let your companion's pose reflect what is on screen." checked={draft.interactionSettings.contextualMessages} onChange={(contextualMessages) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, contextualMessages } })} />
                <ToggleRow label="Remember selected context" description="Save limited routine and milestone memories on this device." checked={draft.interactionSettings.memoryEnabled} onChange={(memoryEnabled) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, memoryEnabled } })} />
                <ToggleRow label="Companion animations" description="Turn off character motion. System reduced-motion preferences are also respected." checked={draft.interactionSettings.animationsEnabled} onChange={(animationsEnabled) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, animationsEnabled } })} />
                <ToggleRow label="Contextual guides" description="Show optional, dismissible first-visit notes." checked={draft.interactionSettings.tutorialsEnabled} onChange={(tutorialsEnabled) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, tutorialsEnabled } })} />
                <OptionGroup
                  label="Ambient movement"
                  value={draft.interactionSettings.frequency}
                  options={[{ value: 'minimal', label: 'Minimal' }, { value: 'balanced', label: 'Balanced' }, { value: 'frequent', label: 'Frequent' }]}
                  onChange={(frequency) => setDraft({ ...draft, interactionSettings: { ...draft.interactionSettings, frequency } })}
                />
                <div className="companion-studio__reset">
                  <div><strong>Start over</strong><small>Reset the character, name and personality. Saved memories are not erased.</small></div>
                  <Button variant="secondary" size="sm" iconLeft={<RotateCcw size={15} />} onClick={() => void resetProfile()}>Reset companion</Button>
                </div>
              </div>
            )}

            {tab === 'tutorials' && (
              <div className="companion-studio__section">
                <div className="companion-studio__section-head">
                  <div><p className="eyebrow">Guided help</p><h2>Short guides, when you want them</h2></div>
                  <Button variant="secondary" size="sm" onClick={() => void runCompanionAction(resetCompanionTutorials, 'Could not reset the guides.')}>Replay all guides</Button>
                </div>
                <p className="form-hint">Guides appear as plain notes on the relevant page, can be dismissed, and do not repeat after completion or dismissal.</p>
                <div className="companion-studio__tutorial-list">
                  {COMPANION_TUTORIALS.map((tutorial) => {
                    const status = companionTutorials.find((item) => item.tutorialId === tutorial.id)?.status
                    return (
                      <Card key={tutorial.id} padding="md">
                        <div><strong>{tutorial.title}</strong><Badge tone={status === 'completed' ? 'success' : 'neutral'}>{status ?? 'not viewed'}</Badge></div>
                        <p>{tutorial.steps.map((step) => step.title).join(' · ')}</p>
                        {status && <Button variant="ghost" size="sm" onClick={() => void runCompanionAction(() => deleteCompanionTutorial(tutorial.id), 'Could not reset this guide.')}>Replay this guide</Button>}
                      </Card>
                    )
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="companion-studio__save">
            {savedMessage && <p role="status">{savedMessage}</p>}
            <Button variant="primary" disabled={!dirty} onClick={() => void saveDraft()}>Save companion settings</Button>
          </div>
          <ConfirmSheet
            open={Boolean(pendingConfirm)}
            title={pendingConfirm?.title ?? ''}
            message={pendingConfirm?.message ?? ''}
            confirmLabel={pendingConfirm?.confirmLabel ?? 'Confirm'}
            destructive
            onClose={() => setPendingConfirm(null)}
            onConfirm={() => void pendingConfirm?.action()}
          />
        </section>
      </div>
    </div>
  )
}
