import { useState } from 'react'
import { ArrowLeft, BookOpen, Lamp, MoonStar, RotateCcw, Sprout } from 'lucide-react'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { SectionHeader } from '../components/ui/SectionHeader'
import { COLLECTIBLES, WORLD_BACKGROUNDS } from '../domain/progression/catalog'
import { getLevelState, getTotalGrowthPoints, getWorldStage, getWorldStageProgress } from '../domain/progression/engine'
import type { WorldLayout, WorldObject } from '../domain/progression/types'
import { usePreviewData } from '../state/preview-data'

const decorationIcons = {
  plant: Sprout,
  lamp: Lamp,
  books: BookOpen,
} as const

export function WorldPage() {
  const { worldLayout, userUnlocks, rewardTransactions, saveWorldLayout, setError } = usePreviewData()
  const [draftState, setDraftState] = useState<{ baseUpdatedAt: string; value: WorldLayout } | null>(null)
  const draft = draftState?.baseUpdatedAt === worldLayout.updatedAt ? draftState.value : worldLayout
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const unlockedIds = new Set(userUnlocks.map((unlock) => unlock.rewardId))
  const availableBackgrounds = WORLD_BACKGROUNDS.filter((background) =>
    background.unlockedByDefault || (background.rewardId && unlockedIds.has(background.rewardId)),
  )
  const availableDecorations = COLLECTIBLES.filter((item) => item.category === 'decoration' && unlockedIds.has(item.id))
  const selectedObject = draft.objects.find((item) => item.id === selectedId) ?? null
  const level = getLevelState(getTotalGrowthPoints(rewardTransactions))
  const stage = getWorldStage(level.level)
  const nextStage = getWorldStage(level.level + 1)

  const updateDraft = (update: (current: WorldLayout) => WorldLayout) => {
    const current = draftState?.baseUpdatedAt === worldLayout.updatedAt ? draftState.value : worldLayout
    setDraftState({ baseUpdatedAt: worldLayout.updatedAt, value: update(current) })
  }

  const updateObject = (id: string, patch: Partial<WorldObject>) => {
    updateDraft((current) => ({
      ...current,
      objects: current.objects.map((item) => item.id === id ? { ...item, ...patch } : item),
    }))
  }

  const place = (rewardId: string) => {
    if (draft.objects.some((item) => item.rewardId === rewardId)) return
    const index = draft.objects.length
    const object: WorldObject = {
      id: `world:${rewardId}`,
      rewardId,
      x: 23 + (index % 3) * 27,
      y: 57 + Math.floor(index / 3) * 16,
      rotation: 0,
    }
    updateDraft((current) => ({ ...current, objects: [...current.objects, object] }))
    setSelectedId(object.id)
  }

  const save = async () => {
    setSaving(true)
    try {
      await saveWorldLayout(draft.backgroundId, draft.objects)
      setDraftState(null)
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save your world.')
    } finally {
      setSaving(false)
    }
  }

  const reset = () => {
    updateDraft((current) => ({ ...current, backgroundId: 'warm-room', objects: [] }))
    setSelectedId(null)
  }

  return (
    <div className="page progression-world">
      <header className="page-head page-head--split">
        <div className="page-head__text">
          <p className="eyebrow">Your personal world</p>
          <h1 className="page-title">A space shaped by showing up.</h1>
          <p className="page-head__sub">
            Place locally earned keepsakes in a quiet little room. Nothing here expires, and your layout is yours to change.
          </p>
        </div>
        <ButtonLink to="/rewards" variant="ghost" iconLeft={<ArrowLeft size={16} />}>Back to progression</ButtonLink>
      </header>

      <Card padding="md" className="world-stage-card">
        <div>
          <p className="eyebrow">Level {level.level} · your current chapter</p>
          <h2>{stage.title}</h2>
          <p>{stage.description}</p>
        </div>
        <div className="world-stage-card__progress" aria-label={`Progress to ${nextStage.title}`}>
          <span>{nextStage.title}</span>
          <div><span style={{ width: `${Math.round(getWorldStageProgress(level.level) * 100)}%` }} /></div>
        </div>
      </Card>

      <div className="world-workspace">
        <Card radius="lg" padding="lg" className="world-scene-card">
          <div
            className={`world-scene ${draft.backgroundId === 'starlit-room' ? 'world-scene--starlit' : ''}`}
            role="group"
            aria-label={`${availableBackgrounds.find((item) => item.id === draft.backgroundId)?.name ?? 'Personal'} world preview`}
          >
            <div className="world-scene__window" aria-hidden="true">
              {draft.backgroundId === 'starlit-room' ? <MoonStar size={30} /> : <span />}
            </div>
            <div className="world-scene__shelf" aria-hidden="true" />
            <div className="world-scene__floor" aria-hidden="true" />
            {draft.objects.map((object) => {
              const collectible = COLLECTIBLES.find((item) => item.id === object.rewardId)
              if (!collectible) return null
              const Icon = decorationIcons[collectible.assetId as keyof typeof decorationIcons]
              if (!Icon) return null
              return (
                <button
                  key={object.id}
                  type="button"
                  className="world-object"
                  style={{ left: `${object.x}%`, top: `${object.y}%`, transform: `translate(-50%, -50%) rotate(${object.rotation}deg)` }}
                  aria-label={`Select ${collectible.name}`}
                  aria-pressed={selectedId === object.id}
                  onClick={() => setSelectedId(object.id)}
                >
                  <Icon size={28} aria-hidden="true" />
                  <span>{collectible.name}</span>
                </button>
              )
            })}
          </div>
          <div className="world-scene__caption">
            <div>
              <p className="eyebrow">Preview</p>
              <h2>{availableBackgrounds.find((item) => item.id === draft.backgroundId)?.name ?? 'Quiet Room'}</h2>
            </div>
            <p>{draft.objects.length} keepsake{draft.objects.length === 1 ? '' : 's'} placed</p>
          </div>
        </Card>

        <div className="world-tools">
          <Card radius="lg" padding="lg" className="card-stack">
            <SectionHeader title="Choose a backdrop" eyebrow="Environment" />
            <div className="world-background-options">
              {availableBackgrounds.map((background) => (
                <button
                  key={background.id}
                  type="button"
                  className="world-background-option"
                  aria-pressed={draft.backgroundId === background.id}
                  onClick={() => updateDraft((current) => ({ ...current, backgroundId: background.id }))}
                >
                  <span className={`world-background-option__swatch world-background-option__swatch--${background.id}`} />
                  <span><strong>{background.name}</strong><small>{background.description}</small></span>
                </button>
              ))}
            </div>
          </Card>

          <Card radius="lg" padding="lg" className="card-stack">
            <SectionHeader
              title="Place a keepsake"
              eyebrow="Your collection"
              description="Each unlocked decoration can be placed once. Select it in the room to adjust its position."
            />
            {availableDecorations.length ? (
              <div className="world-decoration-list">
                {availableDecorations.map((decoration) => {
                  const Icon = decorationIcons[decoration.assetId as keyof typeof decorationIcons] ?? Sprout
                  const placed = draft.objects.some((item) => item.rewardId === decoration.id)
                  return (
                    <div className="world-decoration-row" key={decoration.id}>
                      <span className="world-decoration-row__icon"><Icon size={18} /></span>
                      <span><strong>{decoration.name}</strong><small>{placed ? 'Already placed' : decoration.description}</small></span>
                      <Button variant="soft" size="sm" disabled={placed} onClick={() => place(decoration.id)}>
                        {placed ? 'Placed' : 'Place'}
                      </Button>
                    </div>
                  )
                })}
              </div>
            ) : (
              <p className="progression-muted">Keepsakes will appear here as you reach personal milestones. Nothing needs to be earned on a schedule.</p>
            )}
          </Card>

          {selectedObject && (
            <Card radius="lg" padding="lg" className="card-stack">
              <SectionHeader title="Adjust placement" eyebrow="Selected keepsake" />
              <label className="world-range">
                <span>Horizontal position <output>{Math.round(selectedObject.x)}%</output></span>
                <input type="range" min="8" max="92" value={selectedObject.x} onChange={(event) => updateObject(selectedObject.id, { x: Number(event.currentTarget.value) })} />
              </label>
              <label className="world-range">
                <span>Vertical position <output>{Math.round(selectedObject.y)}%</output></span>
                <input type="range" min="18" max="78" value={selectedObject.y} onChange={(event) => updateObject(selectedObject.id, { y: Number(event.currentTarget.value) })} />
              </label>
              <label className="world-range">
                <span>Rotation <output>{Math.round(selectedObject.rotation)}°</output></span>
                <input type="range" min="-25" max="25" value={selectedObject.rotation} onChange={(event) => updateObject(selectedObject.id, { rotation: Number(event.currentTarget.value) })} />
              </label>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  updateDraft((current) => ({ ...current, objects: current.objects.filter((item) => item.id !== selectedObject.id) }))
                  setSelectedId(null)
                }}
              >
                Remove from room
              </Button>
            </Card>
          )}

          <div className="world-actions">
            <Button variant="ghost" iconLeft={<RotateCcw size={15} />} onClick={reset}>Reset layout</Button>
            <Button variant="primary" disabled={saving} onClick={() => void save()}>{saving ? 'Saving…' : 'Save my world'}</Button>
          </div>
        </div>
      </div>
    </div>
  )
}
