import { useMemo, useState } from 'react'
import { BookOpen, Check, Flower2, Gift, Lamp, MoonStar, Sparkles, Sprout, Star, Trophy } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressBar } from '../components/ui/ProgressBar'
import { SectionHeader } from '../components/ui/SectionHeader'
import { Companion } from '../components/companion/Companion'
import { ACHIEVEMENTS, COLLECTIBLES, QUEST_DEFINITIONS } from '../domain/progression/catalog'
import { createQuestInstance, getLevelState, getTotalGrowthPoints, getWorldStage } from '../domain/progression/engine'
import { localDateKey } from '../domain/habits/scheduling'
import { usePreviewData } from '../state/preview-data'
import { useMediaQuery } from '../hooks/useMediaQuery'

const collectibleIcons = {
  plant: Sprout,
  lamp: Lamp,
  books: BookOpen,
  window: MoonStar,
  bloom: Flower2,
  star: Star,
} as const

function conditionLabel(condition: (typeof COLLECTIBLES)[number]['unlockCondition']): string {
  if (condition.type === 'level') return `Reach level ${condition.level}`
  if (condition.type === 'habit-count') return `Complete ${condition.count} habit sessions`
  if (condition.type === 'streak') return `Reach a ${condition.days}-day scheduled streak`
  if (condition.type === 'weekly-review') return 'Complete a weekly review'
  if (condition.type === 'monthly-review') return 'Complete a monthly review'
  return 'Reach a personal milestone'
}

export function RewardsPage() {
  const {
    companionProfile,
    progressionProfile,
    rewardTransactions,
    levelHistory,
    userUnlocks,
    userQuests,
    userAchievements,
    celebrationHistory,
    todayKey,
    tasks,
    profile,
    completions,
    setProgressionQuestsEnabled,
    activateProgressionQuest,
    dismissProgressionQuest,
    setRewardEquipped,
    dismissCelebration,
    setError,
  } = usePreviewData()

  const points = getTotalGrowthPoints(rewardTransactions)
  const level = getLevelState(points)
  const stage = getWorldStage(level.level)
  const todayTransactions = rewardTransactions.filter((item) => item.activityDate === todayKey)
  const todayPoints = todayTransactions.reduce((total, item) => total + item.amount, 0)
  const weekStart = (() => {
    const date = new Date(`${todayKey}T12:00:00.000Z`)
    date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
    return date.toISOString().slice(0, 10)
  })()
  const weeklyPoints = rewardTransactions
    .filter((item) => item.activityDate >= weekStart && item.activityDate <= todayKey)
    .reduce((total, item) => total + item.amount, 0)
  const habitActionsToday = completions.filter((item) =>
    item.scheduledDate === todayKey && (item.status === 'completed' || item.status === 'partial'),
  ).length
  const completedTasksToday = tasks.filter((task) =>
    task.status === 'completed' &&
    task.completedAt &&
    localDateKey(new Date(task.completedAt), profile?.timezone) === todayKey,
  ).length
  const activeQuests = userQuests.filter((quest) =>
    quest.status === 'active' &&
    (createQuestInstance(quest.questId, `${todayKey}T12:00:00.000Z`)?.id === quest.id || quest.periodKey === 'once'),
  )
  const availableQuests = useMemo(() => QUEST_DEFINITIONS.filter((definition) => {
    const instance = createQuestInstance(definition.id, `${todayKey}T12:00:00.000Z`)
    if (!instance) return false
    return !userQuests.some((quest) => quest.id === instance.id)
  }), [todayKey, userQuests])
  const unlockedIds = new Set(userUnlocks.map((unlock) => unlock.rewardId))
  const recentCelebrations = celebrationHistory.filter((item) => !item.dismissedAt).slice(0, 3)
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [showAllHistory, setShowAllHistory] = useState(false)
  const historyLimit = isMobile && !showAllHistory ? 4 : 12

  const run = (action: () => Promise<void>) => {
    void action().catch((cause: unknown) => setError(cause instanceof Error ? cause.message : 'Could not save this progression change.'))
  }

  return (
    <div className="page progression-page">
      <header className="page-head page-head--split">
        <div className="page-head__text">
          <p className="eyebrow">Progress & keepsakes</p>
          <h1 className="page-title">A journey that belongs to you.</h1>
          <p className="page-head__sub m-hide">
            Points from verified actions — a record of showing up, not a score to protect.
          </p>
        </div>
        <ButtonLink to="/world" variant="secondary" iconLeft={<Sparkles size={16} />}>Visit my world</ButtonLink>
      </header>

      <section className="progression-overview" aria-label="Your progression">
        <Card variant="primary" radius="lg" padding="lg" className="progression-level">
          <div className="progression-level__heading">
            <div>
              <p className="eyebrow">Level {level.level}</p>
              <h2>{level.title}</h2>
            </div>
            <Badge tone="accent" icon={<Sparkles size={13} />}>{points} Growth Points</Badge>
          </div>
          <ProgressBar
            value={level.pointsInLevel}
            max={level.pointsToNextLevel || 1}
            size="md"
            tone="accent"
            label="Progress to next level"
            valueText={level.nextLevelAt === null ? 'Journey continues' : `${level.pointsToNextLevel - level.pointsInLevel} points to level ${level.level + 1}`}
          />
          <p className="progression-level__note">
            {levelHistory.length ? `Your personal world: ${stage.title}.` : 'Your first steps are yours to define.'}
          </p>
        </Card>

        <Card radius="lg" padding="lg" className="progression-daily">
          <p className="eyebrow">Today, at your pace</p>
          <strong className="progression-daily__points">{todayPoints >= 0 ? '+' : ''}{todayPoints} <span>Growth Points</span></strong>
          <p>{habitActionsToday} habit {habitActionsToday === 1 ? 'action' : 'actions'} recorded and {completedTasksToday} {completedTasksToday === 1 ? 'task' : 'tasks'} completed today.</p>
          <div className="progression-daily__companion">
            <Companion
              mood={todayPoints > 0 ? 'happy' : 'idle'}
              size="sm"
              characterId={companionProfile.characterId}
              appearance={companionProfile.appearance}
              animated={companionProfile.interactionSettings.animationsEnabled}
            />
            <span>{todayPoints > 0 ? `${companionProfile.name} is celebrating with you.` : 'A quiet day counts too.'}</span>
          </div>
          <div className="progression-weekly-summary">
            <strong>{weeklyPoints >= 0 ? '+' : ''}{weeklyPoints} this week</strong>
            <span>Since Monday · no weekly target</span>
          </div>
        </Card>
      </section>

      {recentCelebrations.length > 0 && (
        <section className="section-stack" aria-labelledby="progression-celebrations-title">
          <SectionHeader id="progression-celebrations-title" eyebrow="Recent moments" title="Worth keeping" />
          <div className="progression-celebrations">
            {recentCelebrations.map((item) => (
              <Card key={item.id} padding="md" className={`progression-celebration progression-celebration--${item.type}`}>
                <div>
                  <Badge tone={item.type === 'major' ? 'accent' : 'success'}>{item.type === 'major' ? 'Level up' : 'Milestone'}</Badge>
                  <h3>{item.title}</h3>
                  <p>{item.description}</p>
                </div>
                <Button variant="ghost" size="sm" onClick={() => run(() => dismissCelebration(item.id))}>Dismiss</Button>
              </Card>
            ))}
          </div>
        </section>
      )}

      {progressionProfile.questsEnabled && (
        <section className="section-stack" aria-labelledby="progression-quests-title">
          <SectionHeader
            id="progression-quests-title"
            eyebrow="Optional, always"
            title="Small quests"
            description="Choose only what feels useful. You can dismiss a quest at any time; nothing expires into a penalty."
            action={<Button variant="ghost" size="sm" onClick={() => run(() => setProgressionQuestsEnabled(false))}>Turn quests off</Button>}
          />
          {activeQuests.length > 0 && (
            <div className="progression-quest-grid">
              {activeQuests.map((quest) => {
                const definition = QUEST_DEFINITIONS.find((item) => item.id === quest.questId)
                if (!definition) return null
                return (
                  <Card key={quest.id} padding="md" className="progression-quest">
                    <Badge tone={definition.category === 'daily' ? 'accent' : 'neutral'}>{definition.category}</Badge>
                    <h3>{definition.title}</h3>
                    <p>{definition.description}</p>
                    <ProgressBar value={quest.progress} max={quest.target} size="sm" label={`${definition.title} progress`} valueText={`${quest.progress} / ${quest.target}`} />
                    <Button variant="ghost" size="sm" onClick={() => run(() => dismissProgressionQuest(quest.id))}>Let this one go</Button>
                  </Card>
                )
              })}
            </div>
          )}
          {availableQuests.length > 0 && (
            <div className="progression-quest-grid">
              {availableQuests.map((quest) => (
                <Card key={quest.id} padding="md" className="progression-quest progression-quest--available">
                  <Badge tone="neutral">{quest.category}</Badge>
                  <h3>{quest.title}</h3>
                  <p>{quest.description}</p>
                  <span className="progression-quest__reward">+{quest.rewardPoints} points if completed</span>
                  <Button variant="soft" size="sm" onClick={() => run(() => activateProgressionQuest(quest.id))}>Choose quest</Button>
                </Card>
              ))}
            </div>
          )}
          {activeQuests.length === 0 && availableQuests.length === 0 && (
            <p className="progression-muted">No quests are available to choose right now. A fresh daily or weekly quest may appear later.</p>
          )}
        </section>
      )}
      {!progressionProfile.questsEnabled && (
        <Card padding="md" className="progression-quests-off">
          <p>Optional quests are off. Your ordinary progress and keepsakes still work.</p>
          <Button variant="secondary" size="sm" onClick={() => run(() => setProgressionQuestsEnabled(true))}>Turn quests on</Button>
        </Card>
      )}

      <section className="section-stack" aria-labelledby="progression-collectibles-title">
        <SectionHeader
          id="progression-collectibles-title"
          eyebrow="Keepsakes"
          title="A little collection, earned slowly."
          description="Unlocks are deterministic and based on activity you choose to record. No random drops, purchases or missed-day penalties."
        />
        <div className="progression-collectible-grid">
          {COLLECTIBLES.map((item) => {
            const Icon = collectibleIcons[item.assetId as keyof typeof collectibleIcons] ?? Gift
            const unlocked = unlockedIds.has(item.id)
            const unlock = userUnlocks.find((record) => record.rewardId === item.id)
            return (
              <Card key={item.id} padding="md" className="progression-collectible" data-unlocked={unlocked}>
                <span className="progression-collectible__icon"><Icon size={22} aria-hidden="true" /></span>
                <div className="progression-collectible__copy">
                  <div className="progression-collectible__title">
                    <h3>{item.name}</h3>
                    {unlocked && <Badge tone="success" icon={<Check size={12} />}>Collected</Badge>}
                  </div>
                  <p>{item.description}</p>
                  {!unlocked && <span className="progression-collectible__condition">{conditionLabel(item.unlockCondition)}</span>}
                  {unlocked && item.category === 'companion-accessory' && (
                    <Button
                      variant="soft"
                      size="sm"
                      onClick={() => run(() => setRewardEquipped(item.id, !unlock?.equipped))}
                    >
                      {unlock?.equipped ? 'Unequip companion accessory' : 'Equip on companion'}
                    </Button>
                  )}
                  {unlocked && item.category !== 'companion-accessory' && (
                    <ButtonLink variant="ghost" size="sm" to="/world">Place in my world</ButtonLink>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      <section className="section-stack" aria-labelledby="progression-achievements-title">
        <SectionHeader
          id="progression-achievements-title"
          eyebrow="Milestones"
          title="Things you have done."
          description="Achievements are records of real, locally tracked activity. Imported older activity is not converted into new rewards."
        />
        <div className="progression-achievement-grid">
          {ACHIEVEMENTS.map((achievement) => {
            const record = userAchievements.find((item) => item.achievementId === achievement.id)
            return (
              <Card key={achievement.id} padding="md" className="progression-achievement" data-achieved={Boolean(record)}>
                <span className="progression-collectible__icon"><Trophy size={20} aria-hidden="true" /></span>
                <div>
                  <h3>{achievement.title}</h3>
                  <p>{achievement.description}</p>
                  <small>{record ? `Achieved ${new Date(record.achievedAt).toLocaleDateString()}` : 'Not yet recorded'}</small>
                </div>
              </Card>
            )
          })}
        </div>
      </section>

      <section className="section-stack" aria-labelledby="progression-history-title">
        <SectionHeader
          id="progression-history-title"
          eyebrow="History"
          title="A record of your journey."
          description="Every point movement is saved as a local ledger entry; corrections appear as reversals rather than edits."
        />
        <div className="progression-history-grid">
          <Card padding="lg" className="progression-history-card">
            <h3>Recent point activity</h3>
            {rewardTransactions.length ? (
              <ul className="progression-history-list">
                {[...rewardTransactions].reverse().slice(0, historyLimit).map((transaction) => (
                  <li key={transaction.id}>
                    <span><strong>{transaction.reason}</strong><small>{transaction.activityDate}</small></span>
                    <b data-reversed={transaction.amount < 0}>{transaction.amount > 0 ? '+' : ''}{transaction.amount}</b>
                  </li>
                ))}
              </ul>
            ) : <p className="progression-muted">New verified activity will appear here.</p>}
            {isMobile && rewardTransactions.length > 4 && (
              <Button variant="ghost" size="sm" onClick={() => setShowAllHistory((value) => !value)}>
                {showAllHistory ? 'Show fewer' : `Show all ${rewardTransactions.length} entries`}
              </Button>
            )}
          </Card>
          <Card padding="lg" className="progression-history-card">
            <h3>Levels reached</h3>
            {levelHistory.length ? (
              <ul className="progression-level-history">
                {[...levelHistory].reverse().map((entry) => (
                  <li key={`${entry.level}-${entry.achievedAt}`}>
                    <span className="progression-level-history__badge">{entry.level}</span>
                    <span><strong>{entry.title}</strong><small>{new Date(entry.achievedAt).toLocaleDateString()}</small></span>
                  </li>
                ))}
              </ul>
            ) : <p className="progression-muted">Your level history will begin when you reach level 2.</p>}
          </Card>
        </div>
      </section>

      <p className="page-footnote">
        Points come from new verified actions. Habits and tasks are the source of truth — Momo can’t change them.
      </p>
    </div>
  )
}
