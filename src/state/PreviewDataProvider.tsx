import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import {
  clearCompanionHistory as clearCompanionHistoryRecords,
  clearCompanionMemories as clearCompanionMemoryRecords,
  deleteRecord,
  loadProgressionData,
  loadLocalData,
  processProgressionEvent as persistProgressionEvent,
  saveCompanionActivity,
  saveProgressionProfile,
  saveProgressionQuest,
  saveRecord,
  saveRecords,
  saveWorldLayout as persistWorldLayout,
  setRewardEquipped as persistRewardEquipped,
} from '../persistence/database'
import { addCalendarDays, calculateStreak, isHabitScheduledOn, localDateKey } from '../domain/habits/scheduling'
import { getHabitProgressTransition } from '../domain/habits/progress'
import { calculateHabitAdherence, detectMilestones } from '../domain/analytics/analytics'
import {
  createCompanionEvent,
  createCompanionInteraction,
  createMemoryForEvent,
} from '../domain/companion/engine'
import { createDefaultCompanionProfile } from '../domain/companion/types'
import {
  activateProgressionQuest as createProgressionQuest,
  createUpdatedWorldLayout,
  getCollectible,
  getLevelState,
  getProgressionEvolutionStage,
  getTotalGrowthPoints,
} from '../domain/progression/engine'
import { createDefaultProgressionProfile, createDefaultWorldLayout } from '../domain/progression/types'
import type {
  DailyReflection,
  Habit,
  HabitCompletion,
  MonthlyReflection,
  PersonalMilestone,
  Task,
  UserProfile,
  WeeklyReflection,
} from '../domain/habits/types'
import type {
  CompanionEvent,
  CompanionEventDraft,
  CompanionInteraction,
  CompanionMemory,
  CompanionProfile,
  CompanionTutorialRecord,
} from '../domain/companion/types'
import type {
  CelebrationRecord,
  LevelHistoryEntry,
  ProgressionProfile,
  RewardTransaction,
  UserAchievement,
  UserQuest,
  UserUnlock,
  WorldLayout,
} from '../domain/progression/types'
import type {
  MonthlyReflectionDraft,
  PreviewDataValue,
  ReflectionDraft,
  WeeklyReflectionDraft,
} from './preview-data'
import { PreviewDataContext } from './preview-data'

const nowIso = () => new Date().toISOString()

export function PreviewDataProvider({ children }: { children: ReactNode }) {
  const [habits, setHabits] = useState<Habit[]>([])
  const [tasks, setTasks] = useState<Task[]>([])
  const [completions, setCompletions] = useState<HabitCompletion[]>([])
  const [reflections, setReflections] = useState<DailyReflection[]>([])
  const [weeklyReflections, setWeeklyReflections] = useState<WeeklyReflection[]>([])
  const [monthlyReflections, setMonthlyReflections] = useState<MonthlyReflection[]>([])
  const [milestones, setMilestones] = useState<PersonalMilestone[]>([])
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [companionProfile, setCompanionProfile] = useState<CompanionProfile>(() => createDefaultCompanionProfile())
  const [companionMemories, setCompanionMemories] = useState<CompanionMemory[]>([])
  const [companionInteractions, setCompanionInteractions] = useState<CompanionInteraction[]>([])
  const [companionEvents, setCompanionEvents] = useState<CompanionEvent[]>([])
  const [companionTutorials, setCompanionTutorials] = useState<CompanionTutorialRecord[]>([])
  const [progressionProfile, setProgressionProfile] = useState<ProgressionProfile>(() => createDefaultProgressionProfile())
  const [rewardTransactions, setRewardTransactions] = useState<RewardTransaction[]>([])
  const [levelHistory, setLevelHistory] = useState<LevelHistoryEntry[]>([])
  const [userUnlocks, setUserUnlocks] = useState<UserUnlock[]>([])
  const [userQuests, setUserQuests] = useState<UserQuest[]>([])
  const [worldLayout, setWorldLayout] = useState<WorldLayout>(() => createDefaultWorldLayout())
  const [userAchievements, setUserAchievements] = useState<UserAchievement[]>([])
  const [celebrationHistory, setCelebrationHistory] = useState<CelebrationRecord[]>([])
  const [ready, setReady] = useState(false)
  const [error, setErrorState] = useState<string | null>(null)
  const [clock, setClock] = useState(() => new Date())
  const companionStartupChecked = useRef(false)

  const applyProgressionData = useCallback((data: Awaited<ReturnType<typeof loadProgressionData>>) => {
    if (data.progressionProfile) setProgressionProfile(data.progressionProfile)
    setRewardTransactions(data.rewardTransactions ?? [])
    setLevelHistory(data.levelHistory ?? [])
    setUserUnlocks(data.userUnlocks ?? [])
    setUserQuests(data.userQuests ?? [])
    if (data.worldLayout) setWorldLayout(data.worldLayout)
    setUserAchievements(data.userAchievements ?? [])
    setCelebrationHistory(data.celebrationHistory ?? [])
    if (data.companionProfile) setCompanionProfile(data.companionProfile)
  }, [])

  const emitCompanionEvent = useCallback(async (draft: CompanionEventDraft) => {
    const baseEvent = createCompanionEvent(draft)
    const localHour = Number(new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      hour12: false,
      timeZone: profile?.timezone,
    }).format(new Date(baseEvent.createdAt)))
    const timeOfDay = localHour < 12 ? 'morning'
      : localHour < 17 ? 'afternoon'
        : localHour < 21 ? 'evening'
          : 'night'
    const event = {
      ...baseEvent,
      context: {
        ...baseEvent.context,
        activityDate: baseEvent.context.activityDate ?? localDateKey(new Date(baseEvent.createdAt), profile?.timezone),
        timeOfDay: baseEvent.context.timeOfDay ?? timeOfDay,
      },
    }
    try {
      await persistProgressionEvent(event)
      applyProgressionData(await loadProgressionData())
    } catch (cause) {
      setErrorState(`Your change was saved, but progression could not be updated: ${cause instanceof Error ? cause.message : 'local storage failed.'}`)
    }
    if (!companionProfile.interactionSettings.enabled || companionEvents.some((item) => item.id === event.id)) return
    const memory = companionProfile.interactionSettings.memoryEnabled ? createMemoryForEvent(event) : null
    const interaction = createCompanionInteraction(event, companionProfile, companionMemories, companionInteractions)
    const processed = { ...event, processedAt: nowIso() }
    try {
      await saveCompanionActivity(processed, interaction, memory)
    } catch (cause) {
      setErrorState(`Your change was saved, but companion history could not be updated: ${cause instanceof Error ? cause.message : 'local storage failed.'}`)
      return
    }
    setCompanionEvents((previous) => [processed, ...previous.filter((item) => item.id !== event.id)].slice(0, 250))
    if (memory) setCompanionMemories((previous) => [memory, ...previous.filter((item) => item.id !== memory.id)])
    if (interaction) setCompanionInteractions((previous) => [interaction, ...previous.filter((item) => item.id !== interaction.id)].slice(0, 100))
  }, [applyProgressionData, companionEvents, companionInteractions, companionMemories, companionProfile, profile?.timezone])

  useEffect(() => {
    const updateClock = () => setClock(new Date())
    const interval = window.setInterval(updateClock, 60_000)
    window.addEventListener('focus', updateClock)
    return () => {
      window.clearInterval(interval)
      window.removeEventListener('focus', updateClock)
    }
  }, [])

  const synchronizeMilestones = useCallback(async (
    currentHabits: Habit[],
    currentCompletions: HabitCompletion[],
    currentMilestones: PersonalMilestone[],
    timeZone?: string,
  ) => {
    const candidates = detectMilestones(
      currentHabits,
      currentCompletions,
      localDateKey(new Date(), timeZone),
      timeZone,
    )
    const knownIds = new Set(currentMilestones.map((item) => item.id))
    const candidateIds = new Set(candidates.map((item) => item.id))
    const additions = candidates.filter((item) => !knownIds.has(item.id))
    const stale = currentMilestones.filter((item) => !candidateIds.has(item.id))
    if (additions.length) await saveRecords('milestones', additions)
    await Promise.all(stale.map((item) => deleteRecord('milestones', item.id)))
    const staleIds = new Set(stale.map((item) => item.id))
    const merged = [...currentMilestones.filter((item) => !staleIds.has(item.id)), ...additions]
    return merged
  }, [])

  const ensureCompanionProfile = useCallback(async (
    data: Awaited<ReturnType<typeof loadLocalData>>,
  ): Promise<CompanionProfile> => {
    if (data.companionProfile) return data.companionProfile
    const companion = createDefaultCompanionProfile()
    await saveRecord('companionProfiles', companion)
    return companion
  }, [])

  const applySnapshot = useCallback(async (data: Awaited<ReturnType<typeof loadLocalData>>) => {
    const companion = await ensureCompanionProfile(data)
    const storedMilestones = await synchronizeMilestones(
      data.habits,
      data.completions,
      data.milestones ?? [],
      data.profile?.timezone,
    )
    setHabits(data.habits)
    setTasks(data.tasks)
    setCompletions(data.completions)
    setReflections(data.reflections)
    setWeeklyReflections(data.weeklyReflections ?? [])
    setMonthlyReflections(data.monthlyReflections ?? [])
    setMilestones(storedMilestones)
    setProfile(data.profile)
    setCompanionProfile(companion)
    setCompanionMemories(data.companionMemories ?? [])
    setCompanionInteractions(data.companionInteractions ?? [])
    setCompanionEvents(data.companionEvents ?? [])
    setCompanionTutorials(data.companionTutorials ?? [])
    applyProgressionData(data)
  }, [applyProgressionData, ensureCompanionProfile, synchronizeMilestones])

  const refresh = useCallback(async () => {
    await applySnapshot(await loadLocalData())
  }, [applySnapshot])

  useEffect(() => {
    let active = true
    loadLocalData()
      .then(async (data) => {
        const companion = await ensureCompanionProfile(data)
        const storedMilestones = await synchronizeMilestones(
          data.habits,
          data.completions,
          data.milestones ?? [],
          data.profile?.timezone,
        )
        if (!active) return
        setHabits(data.habits)
        setTasks(data.tasks)
        setCompletions(data.completions)
        setReflections(data.reflections)
        setWeeklyReflections(data.weeklyReflections ?? [])
        setMonthlyReflections(data.monthlyReflections ?? [])
        setMilestones(storedMilestones)
        setProfile(data.profile)
        setCompanionProfile(companion)
        setCompanionMemories(data.companionMemories ?? [])
        setCompanionInteractions(data.companionInteractions ?? [])
        setCompanionEvents(data.companionEvents ?? [])
        setCompanionTutorials(data.companionTutorials ?? [])
        applyProgressionData(data)
      })
      .catch((cause: unknown) => {
        if (active) setErrorState(cause instanceof Error ? cause.message : 'Could not load your local data.')
      })
      .finally(() => {
        if (active) setReady(true)
      })
    return () => {
      active = false
    }
  }, [applyProgressionData, ensureCompanionProfile, synchronizeMilestones])

  const todayKey = localDateKey(clock, profile?.timezone)
  useEffect(() => {
    if (!ready || companionStartupChecked.current) return
    companionStartupChecked.current = true
    const now = new Date()
    const seenKey = 'todoom-companion-last-seen'
    try {
      const lastSeen = window.localStorage.getItem(seenKey)
      window.localStorage.setItem(seenKey, now.toISOString())
      if (lastSeen && Number.isFinite(Date.parse(lastSeen)) && now.getTime() - Date.parse(lastSeen) >= 24 * 60 * 60 * 1000) {
        // The event callback awaits IndexedDB writes before its provider state updates.
        // oxlint-disable-next-line react/set-state-in-effect
        void emitCompanionEvent({
          eventType: 'USER_RETURNED',
          entityId: 'local',
          dedupeKey: `return:${todayKey}`,
          createdAt: now.toISOString(),
        })
      }
    } catch (cause) {
      setErrorState(`Could not save the companion’s last-visit preference: ${cause instanceof Error ? cause.message : 'browser storage is unavailable.'}`)
    }

    const previousDate = addCalendarDays(todayKey, -1)
    for (const habit of habits) {
      if (!isHabitScheduledOn(habit, previousDate, profile?.timezone)) continue
      const existing = completions.find((item) => item.habitId === habit.id && item.scheduledDate === previousDate)
      if (existing) continue
      void emitCompanionEvent({
        eventType: 'HABIT_MISSED',
        entityId: habit.id,
        dedupeKey: `missed:${habit.id}:${previousDate}`,
        createdAt: now.toISOString(),
        context: { habitName: habit.name, habitCategory: habit.category },
      })
    }
  }, [ready, todayKey, habits, completions, profile?.timezone, emitCompanionEvent])

  const maybeCelebrateDailyPlan = useCallback(async (
    currentCompletions: HabitCompletion[],
    currentTasks: Task[],
  ) => {
    const scheduled = habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone))
    const plannedTasks = currentTasks.filter((task) => task.dueDate === todayKey)
    if (!scheduled.length && !plannedTasks.length) return
    const habitsDone = scheduled.every((habit) => currentCompletions.some((record) =>
      record.habitId === habit.id && record.scheduledDate === todayKey && record.status === 'completed',
    ))
    if (habitsDone && plannedTasks.every((task) => task.status === 'completed')) {
      await emitCompanionEvent({
        eventType: 'DAILY_PLAN_COMPLETED',
        entityId: todayKey,
        dedupeKey: `daily-plan:${todayKey}`,
        context: { completedCount: scheduled.length + plannedTasks.length },
      })
    }
  }, [emitCompanionEvent, habits, profile?.timezone, todayKey])

  const saveProfile = useCallback<PreviewDataValue['saveProfile']>(async (values) => {
    const current = await loadLocalData()
    const timestamp = nowIso()
    const next: UserProfile = {
      ...values,
      id: 'local',
      createdAt: current.profile?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('profile', next)
    setProfile(next)
    setErrorState(null)
    if (!current.profile?.onboardingCompletedAt && next.onboardingCompletedAt) {
      await emitCompanionEvent({
        eventType: 'USER_ONBOARDED',
        entityId: next.id,
        createdAt: timestamp,
      })
    }
  }, [emitCompanionEvent])

  const updateCompanionProfile = useCallback<PreviewDataValue['updateCompanionProfile']>(async (draft) => {
    const timestamp = nowIso()
    const specialUnlocks = userUnlocks.filter((unlock) => {
      const reward = getCollectible(unlock.rewardId)
      return reward?.category === 'companion-accessory'
    })
    const selectedUnlock = specialUnlocks.find((unlock) =>
      getCollectible(unlock.rewardId)?.companionAccessory === draft.appearance.accessory,
    )
    if (['growth-bloom', 'star-pin'].includes(draft.appearance.accessory) && !selectedUnlock) {
      throw new Error('Unlock this companion keepsake before equipping it.')
    }
    const next: CompanionProfile = {
      ...draft,
      id: 'local',
      createdAt: companionProfile.createdAt,
      updatedAt: timestamp,
    }
    await saveRecord('companionProfiles', next)
    await Promise.all(specialUnlocks.map((unlock) => persistRewardEquipped(
      unlock.rewardId,
      unlock.rewardId === selectedUnlock?.rewardId,
    )))
    setUserUnlocks((previous) => previous.map((unlock) =>
      specialUnlocks.some((item) => item.rewardId === unlock.rewardId)
        ? { ...unlock, equipped: unlock.rewardId === selectedUnlock?.rewardId }
        : unlock,
    ))
    setCompanionProfile(next)
    await emitCompanionEvent({ eventType: 'COMPANION_PROFILE_UPDATED', entityId: 'local', createdAt: timestamp })
    setErrorState(null)
  }, [companionProfile.createdAt, emitCompanionEvent, userUnlocks])

  const resetCompanion = useCallback<PreviewDataValue['resetCompanion']>(async () => {
    const defaults = createDefaultCompanionProfile(nowIso())
    const resolvedLevel = getLevelState(getTotalGrowthPoints(rewardTransactions)).level
    const next = {
      ...defaults,
      createdAt: companionProfile.createdAt,
      evolution: { stage: getProgressionEvolutionStage(resolvedLevel), source: 'phase4-progression' as const },
    }
    await saveRecord('companionProfiles', next)
    const accessoryUnlocks = userUnlocks.filter((unlock) =>
      getCollectible(unlock.rewardId)?.category === 'companion-accessory',
    )
    await Promise.all(accessoryUnlocks.map((unlock) => persistRewardEquipped(unlock.rewardId, false)))
    setUserUnlocks((previous) => previous.map((unlock) =>
      accessoryUnlocks.some((item) => item.rewardId === unlock.rewardId)
        ? { ...unlock, equipped: false }
        : unlock,
    ))
    setCompanionProfile(next)
    setErrorState(null)
  }, [companionProfile.createdAt, rewardTransactions, userUnlocks])

  const dismissCompanionInteraction = useCallback<PreviewDataValue['dismissCompanionInteraction']>(async (id) => {
    const existing = companionInteractions.find((item) => item.id === id)
    if (!existing || existing.dismissedAt) return
    const next = { ...existing, dismissedAt: nowIso() }
    await saveRecord('companionInteractions', next)
    setCompanionInteractions((previous) => previous.map((item) => item.id === id ? next : item))
  }, [companionInteractions])

  const deleteCompanionMemory = useCallback<PreviewDataValue['deleteCompanionMemory']>(async (id) => {
    await deleteRecord('companionMemories', id)
    setCompanionMemories((previous) => previous.filter((item) => item.id !== id))
  }, [])

  const clearCompanionMemory = useCallback<PreviewDataValue['clearCompanionMemory']>(async () => {
    await clearCompanionMemoryRecords()
    setCompanionMemories([])
  }, [])

  const clearCompanionHistory = useCallback<PreviewDataValue['clearCompanionHistory']>(async () => {
    await clearCompanionHistoryRecords()
    setCompanionEvents([])
    setCompanionInteractions([])
  }, [])

  const saveCompanionTutorial = useCallback<PreviewDataValue['saveCompanionTutorial']>(async (tutorialId, status) => {
    const next: CompanionTutorialRecord = {
      id: tutorialId,
      tutorialId,
      status,
      updatedAt: nowIso(),
    }
    await saveRecord('companionTutorials', next)
    setCompanionTutorials((previous) => [next, ...previous.filter((item) => item.tutorialId !== tutorialId)])
  }, [])

  const deleteCompanionTutorial = useCallback<PreviewDataValue['deleteCompanionTutorial']>(async (tutorialId) => {
    await deleteRecord('companionTutorials', tutorialId)
    setCompanionTutorials((previous) => previous.filter((item) => item.tutorialId !== tutorialId))
  }, [])

  const resetCompanionTutorials = useCallback<PreviewDataValue['resetCompanionTutorials']>(async () => {
    await Promise.all(companionTutorials.map((item) => deleteRecord('companionTutorials', item.id)))
    setCompanionTutorials([])
  }, [companionTutorials])

  const setProgressionQuestsEnabled = useCallback<PreviewDataValue['setProgressionQuestsEnabled']>(async (enabled) => {
    const next = { ...progressionProfile, questsEnabled: enabled, updatedAt: nowIso() }
    await saveProgressionProfile(next)
    setProgressionProfile(next)
  }, [progressionProfile])

  const activateProgressionQuest = useCallback<PreviewDataValue['activateProgressionQuest']>(async (questId) => {
    if (!progressionProfile.questsEnabled) throw new Error('Optional quests are currently turned off.')
    const quest = createProgressionQuest(questId, userQuests, nowIso(), todayKey)
    if (!quest) throw new Error('This quest is already active or has been completed.')
    await saveProgressionQuest(quest)
    setUserQuests((previous) => [quest, ...previous])
  }, [progressionProfile.questsEnabled, todayKey, userQuests])

  const dismissProgressionQuest = useCallback<PreviewDataValue['dismissProgressionQuest']>(async (questId) => {
    const existing = userQuests.find((quest) => quest.id === questId)
    if (!existing || existing.status !== 'active') return
    const next = { ...existing, status: 'dismissed' as const }
    await saveProgressionQuest(next)
    setUserQuests((previous) => previous.map((quest) => quest.id === questId ? next : quest))
  }, [userQuests])

  const saveWorldLayout = useCallback<PreviewDataValue['saveWorldLayout']>(async (backgroundId, objects) => {
    const next = createUpdatedWorldLayout(worldLayout, backgroundId, objects, userUnlocks, nowIso())
    if (!next) throw new Error('Choose only backgrounds and decorations you have unlocked.')
    await persistWorldLayout(next)
    setWorldLayout(next)
    applyProgressionData(await loadProgressionData())
  }, [applyProgressionData, userUnlocks, worldLayout])

  const setRewardEquipped = useCallback<PreviewDataValue['setRewardEquipped']>(async (rewardId, equipped) => {
    const collectible = getCollectible(rewardId)
    if (!collectible) throw new Error('That keepsake is not available.')
    if (collectible.category === 'companion-accessory') {
      const accessory: CompanionProfile['appearance']['accessory'] = equipped
        ? collectible.companionAccessory ?? 'none'
        : companionProfile.appearance.accessory === collectible.companionAccessory
          ? 'none'
          : companionProfile.appearance.accessory
      const next = {
        ...companionProfile,
        appearance: { ...companionProfile.appearance, accessory },
        updatedAt: nowIso(),
      }
      await saveRecord('companionProfiles', next)
      setCompanionProfile(next)
      const accessoryUnlocks = userUnlocks.filter((unlock) =>
        getCollectible(unlock.rewardId)?.category === 'companion-accessory',
      )
      await Promise.all(accessoryUnlocks.map((unlock) => persistRewardEquipped(
        unlock.rewardId,
        equipped && unlock.rewardId === rewardId,
      )))
      setUserUnlocks((previous) => previous.map((unlock) =>
        accessoryUnlocks.some((item) => item.rewardId === unlock.rewardId)
          ? { ...unlock, equipped: equipped && unlock.rewardId === rewardId }
          : unlock,
      ))
      return
    }
    await persistRewardEquipped(rewardId, equipped)
    setUserUnlocks((previous) => previous.map((unlock) => unlock.rewardId === rewardId ? { ...unlock, equipped } : unlock))
  }, [companionProfile, userUnlocks])

  const dismissCelebration = useCallback<PreviewDataValue['dismissCelebration']>(async (id) => {
    const existing = celebrationHistory.find((item) => item.id === id)
    if (!existing || existing.dismissedAt) return
    const next = { ...existing, dismissedAt: nowIso() }
    await saveRecord('celebrationHistory', next)
    setCelebrationHistory((previous) => previous.map((item) => item.id === id ? next : item))
  }, [celebrationHistory])

  const saveReflection = useCallback<PreviewDataValue['saveReflection']>(async (draft: ReflectionDraft, date) => {
    const existing = reflections.find((item) => item.date === date)
    const next: DailyReflection = {
      ...draft,
      id: existing?.id ?? date,
      date,
      createdAt: existing?.createdAt ?? nowIso(),
      updatedAt: nowIso(),
    }
    await saveRecord('reflections', next)
    setReflections((previous) => existing ? previous.map((item) => item.id === existing.id ? next : item) : [...previous, next])
    setErrorState(null)
    if (!existing) {
      await emitCompanionEvent({
        eventType: 'JOURNAL_ENTRY_CREATED',
        entityId: date,
        dedupeKey: `journal:${date}`,
        createdAt: next.createdAt,
      })
    }
  }, [emitCompanionEvent, reflections])

  const saveWeeklyReflection = useCallback<PreviewDataValue['saveWeeklyReflection']>(async (draft: WeeklyReflectionDraft) => {
    const existing = weeklyReflections.find((item) => item.periodStart === draft.periodStart && item.periodEnd === draft.periodEnd)
    const timestamp = nowIso()
    const next: WeeklyReflection = {
      ...draft,
      id: existing?.id ?? draft.periodStart,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('weeklyReflections', next)
    setWeeklyReflections((previous) => existing
      ? previous.map((item) => item.id === existing.id ? next : item)
      : [...previous, next])
    setErrorState(null)
    if (!existing) {
      await emitCompanionEvent({
        eventType: 'WEEKLY_REVIEW_COMPLETED',
        entityId: draft.periodStart,
        dedupeKey: `weekly-review:${draft.periodStart}:${draft.periodEnd}`,
        createdAt: timestamp,
      })
      const daysInPeriod = Math.round(
        (Date.parse(`${draft.periodEnd}T00:00:00Z`) - Date.parse(`${draft.periodStart}T00:00:00Z`)) / 86_400_000,
      ) + 1
      const previousRange = {
        start: addCalendarDays(draft.periodStart, -daysInPeriod),
        end: addCalendarDays(draft.periodEnd, -daysInPeriod),
      }
      const currentStats = calculateHabitAdherence(
        habits,
        completions,
        { start: draft.periodStart, end: draft.periodEnd },
        todayKey,
        profile?.timezone,
      )
      const previousStats = calculateHabitAdherence(
        habits,
        completions,
        previousRange,
        todayKey,
        profile?.timezone,
      )
      const currentScheduled = currentStats.reduce((sum, item) => sum + item.scheduled, 0)
      const previousScheduled = previousStats.reduce((sum, item) => sum + item.scheduled, 0)
      if (currentScheduled > 0 && previousScheduled > 0) {
        const currentConsistency = Math.round(
          currentStats.reduce((sum, item) => sum + item.completed, 0) / currentScheduled * 100,
        )
        const previousConsistency = Math.round(
          previousStats.reduce((sum, item) => sum + item.completed, 0) / previousScheduled * 100,
        )
        if (currentConsistency !== previousConsistency) {
          await emitCompanionEvent({
            eventType: currentConsistency > previousConsistency ? 'CONSISTENCY_IMPROVED' : 'CONSISTENCY_DECLINED',
            entityId: draft.periodStart,
            dedupeKey: `consistency:${draft.periodStart}:${draft.periodEnd}`,
            createdAt: timestamp,
            context: { currentConsistency, previousConsistency },
          })
        }
      }
    }
  }, [emitCompanionEvent, weeklyReflections, habits, completions, todayKey, profile?.timezone])

  const saveMonthlyReflection = useCallback<PreviewDataValue['saveMonthlyReflection']>(async (draft: MonthlyReflectionDraft) => {
    const existing = monthlyReflections.find((item) => item.month === draft.month)
    const timestamp = nowIso()
    const next: MonthlyReflection = {
      ...draft,
      id: existing?.id ?? draft.month,
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
    }
    await saveRecord('monthlyReflections', next)
    setMonthlyReflections((previous) => existing
      ? previous.map((item) => item.id === existing.id ? next : item)
      : [...previous, next])
    setErrorState(null)
    if (!existing) {
      await emitCompanionEvent({
        eventType: 'MONTHLY_REVIEW_COMPLETED',
        entityId: draft.month,
        dedupeKey: `monthly-review:${draft.month}`,
        createdAt: timestamp,
      })
    }
  }, [emitCompanionEvent, monthlyReflections])

  const deleteReflection = useCallback<PreviewDataValue['deleteReflection']>(async (type, id) => {
    const store = type === 'daily' ? 'reflections' : type === 'weekly' ? 'weeklyReflections' : 'monthlyReflections'
    await deleteRecord(store, id)
    if (type === 'daily') setReflections((previous) => previous.filter((item) => item.id !== id))
    if (type === 'weekly') setWeeklyReflections((previous) => previous.filter((item) => item.id !== id))
    if (type === 'monthly') setMonthlyReflections((previous) => previous.filter((item) => item.id !== id))
    setErrorState(null)
  }, [])

  const saveHabit = useCallback<PreviewDataValue['saveHabit']>(async (draft, id) => {
    const existing = habits.find((habit) => habit.id === id)
    const timestamp = nowIso()
    const next: Habit = {
      ...draft,
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      order: existing?.order ?? habits.length,
    }
    await saveRecord('habits', next)
    setHabits((previous) => existing ? previous.map((habit) => habit.id === next.id ? next : habit) : [...previous, next])
    const updatedHabits = existing
      ? habits.map((habit) => habit.id === next.id ? next : habit)
      : [...habits, next]
    const updatedMilestones = await synchronizeMilestones(updatedHabits, completions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
    if (!existing) {
      await emitCompanionEvent({
        eventType: 'HABIT_CREATED',
        entityId: next.id,
        createdAt: timestamp,
        context: {
          habitName: next.name,
          habitCategory: next.category,
          minimumAction: next.minimumAction,
          targetAction: next.targetAction,
          goal: next.identityGoal,
        },
      })
    } else if (existing.status === 'paused' && next.status === 'active') {
      await emitCompanionEvent({
        eventType: 'HABIT_RESUMED',
        entityId: next.id,
        createdAt: timestamp,
        context: { habitName: next.name, habitCategory: next.category },
      })
    } else if (
      existing.minimumAction !== next.minimumAction ||
      existing.targetAction !== next.targetAction ||
      existing.targetValue !== next.targetValue
    ) {
      await emitCompanionEvent({
        eventType: 'HABIT_TARGET_CHANGED',
        entityId: next.id,
        createdAt: timestamp,
        context: { habitName: next.name, minimumAction: next.minimumAction, targetAction: next.targetAction },
      })
    }
    return next.id
  }, [habits, completions, milestones, profile?.timezone, synchronizeMilestones, emitCompanionEvent])

  const archiveHabit = useCallback<PreviewDataValue['archiveHabit']>(async (id) => {
    const habit = habits.find((item) => item.id === id)
    if (!habit) return
    const archived = { ...habit, status: 'archived' as const, archivedOn: todayKey, updatedAt: nowIso() }
    await saveRecord('habits', archived)
    setHabits((previous) => previous.map((item) => item.id === id ? archived : item))
    setErrorState(null)
  }, [habits, todayKey])

  const recordHabit = useCallback<PreviewDataValue['recordHabit']>(async (id, status, actualValue, notes = '') => {
    const existing = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    const next: HabitCompletion = {
      id: existing?.id ?? `${id}:${todayKey}`,
      habitId: id,
      scheduledDate: todayKey,
      status,
      actualValue,
      unit: habits.find((habit) => habit.id === id)?.unit,
      notes,
      completedAt: nowIso(),
    }
    await saveRecord('completions', next)
    const updatedCompletions = existing
      ? completions.map((item) => item.id === existing.id ? next : item)
      : [...completions, next]
    setCompletions(updatedCompletions)
    const updatedMilestones = await synchronizeMilestones(habits, updatedCompletions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
    const newMilestones = updatedMilestones.filter((item) => !milestones.some((known) => known.id === item.id))
    for (const milestone of newMilestones) {
      if (milestone.achievedAt !== next.completedAt) continue
      await emitCompanionEvent({
        eventType: 'PERSONAL_RECORD_ACHIEVED',
        entityId: milestone.relatedEntityId ?? milestone.id,
        dedupeKey: `record:${milestone.id}`,
        createdAt: milestone.achievedAt,
        context: { goal: milestone.title },
      })
    }
    const habit = habits.find((item) => item.id === id)
    const progressTransition = getHabitProgressTransition(existing, next)
    if (progressTransition === 'undo' || progressTransition === 'replace') {
      await emitCompanionEvent({
        eventType: 'HABIT_UNDONE',
        entityId: id,
        createdAt: next.completedAt,
        context: { habitName: habit?.name, activityDate: next.scheduledDate },
      })
    }
    if (progressTransition === 'record' || progressTransition === 'replace') {
      const streak = habit ? calculateStreak(habit, updatedCompletions, todayKey, profile?.timezone) : 0
      await emitCompanionEvent({
        eventType: 'HABIT_COMPLETED',
        entityId: id,
        createdAt: next.completedAt,
        context: {
          habitName: habit?.name,
          habitCategory: habit?.category,
          completedCount: updatedCompletions.filter((item) => item.status === 'completed').length,
          streak,
          activityDate: next.scheduledDate,
          completionTier: status === 'partial' || (
            actualValue !== undefined && habit?.targetValue !== undefined && actualValue < habit.targetValue
          ) ? 'minimum' : 'target',
        },
      })
      if (status === 'completed' && [3, 7, 14, 30].includes(streak)) {
        await emitCompanionEvent({
          eventType: 'HABIT_STREAK_MILESTONE',
          entityId: id,
          dedupeKey: `streak:${id}:${streak}`,
          createdAt: next.completedAt,
          context: { habitName: habit?.name, streak, activityDate: next.scheduledDate },
        })
      }
    }
    await maybeCelebrateDailyPlan(updatedCompletions, tasks)
  }, [completions, habits, milestones, profile?.timezone, synchronizeMilestones, todayKey, emitCompanionEvent, maybeCelebrateDailyPlan, tasks])

  const undoHabit = useCallback<PreviewDataValue['undoHabit']>(async (id) => {
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    if (!record) return
    await deleteRecord('completions', record.id)
    const updatedCompletions = completions.filter((item) => item.id !== record.id)
    setCompletions(updatedCompletions)
    const updatedMilestones = await synchronizeMilestones(habits, updatedCompletions, milestones, profile?.timezone)
    setMilestones(updatedMilestones)
    setErrorState(null)
    if (record.status === 'completed' || record.status === 'partial') {
      await emitCompanionEvent({
        eventType: 'HABIT_UNDONE',
        entityId: id,
        createdAt: nowIso(),
        context: { habitName: habits.find((habit) => habit.id === id)?.name, activityDate: record.scheduledDate },
      })
    }
  }, [completions, habits, milestones, profile?.timezone, synchronizeMilestones, todayKey, emitCompanionEvent])

  const toggleHabit = useCallback<PreviewDataValue['toggleHabit']>(async (id) => {
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    if (record?.status === 'completed' || record?.status === 'partial') await undoHabit(id)
    else await recordHabit(id, 'completed')
  }, [completions, recordHabit, todayKey, undoHabit])

  const reorderHabit = useCallback<PreviewDataValue['reorderHabit']>(async (id, direction) => {
    const index = habits.findIndex((habit) => habit.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= habits.length) return
    const reordered = [...habits]
    ;[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]]
    const updated = reordered.map((habit, order) => ({ ...habit, order, updatedAt: nowIso() }))
    await saveRecords('habits', updated)
    setHabits(updated)
    setErrorState(null)
  }, [habits])

  const saveTask = useCallback<PreviewDataValue['saveTask']>(async (draft, id) => {
    const existing = tasks.find((task) => task.id === id)
    const timestamp = nowIso()
    const next: Task = {
      ...draft,
      id: existing?.id ?? crypto.randomUUID(),
      createdAt: existing?.createdAt ?? timestamp,
      updatedAt: timestamp,
      completedAt: draft.status === 'completed' ? existing?.completedAt ?? timestamp : undefined,
      order: existing?.order ?? tasks.length,
    }
    await saveRecord('tasks', next)
    setTasks((previous) => existing ? previous.map((task) => task.id === next.id ? next : task) : [...previous, next])
    setErrorState(null)
    if (!existing) {
      await emitCompanionEvent({
        eventType: 'TASK_CREATED',
        entityId: next.id,
        createdAt: timestamp,
        context: { taskTitle: next.title, taskPriority: next.priority, taskEstimatedDuration: next.estimatedDuration },
      })
    } else if (existing.dueDate !== next.dueDate || existing.scheduledTime !== next.scheduledTime) {
      await emitCompanionEvent({
        eventType: next.dueDate > existing.dueDate ? 'TASK_POSTPONED' : 'TASK_RESCHEDULED',
        entityId: next.id,
        createdAt: timestamp,
        context: { taskTitle: next.title, taskPriority: next.priority, taskEstimatedDuration: next.estimatedDuration },
      })
    }
    return next.id
  }, [tasks, emitCompanionEvent])

  const toggleTask = useCallback<PreviewDataValue['toggleTask']>(async (id) => {
    const task = tasks.find((item) => item.id === id)
    if (!task) return
    const completed = task.status !== 'completed'
    const updated = { ...task, status: completed ? 'completed' as const : 'active' as const, completedAt: completed ? nowIso() : undefined, updatedAt: nowIso() }
    await saveRecord('tasks', updated)
    setTasks((previous) => previous.map((item) => item.id === id ? updated : item))
    setErrorState(null)
    if (completed) {
      await emitCompanionEvent({
        eventType: 'TASK_COMPLETED',
        entityId: id,
        createdAt: updated.completedAt ?? updated.updatedAt,
        context: {
          taskTitle: task.title,
          taskPriority: task.priority,
          taskEstimatedDuration: task.estimatedDuration,
          activityDate: localDateKey(new Date(updated.completedAt ?? updated.updatedAt), profile?.timezone),
        },
      })
    } else if (task.status === 'completed') {
      await emitCompanionEvent({
        eventType: 'TASK_UNDONE',
        entityId: id,
        createdAt: updated.updatedAt,
        context: {
          taskTitle: task.title,
          taskPriority: task.priority,
          taskEstimatedDuration: task.estimatedDuration,
          activityDate: task.completedAt ? localDateKey(new Date(task.completedAt), profile?.timezone) : todayKey,
        },
      })
    }
    const updatedTasks = tasks.map((item) => item.id === id ? updated : item)
    await maybeCelebrateDailyPlan(completions, updatedTasks)
  }, [tasks, emitCompanionEvent, completions, maybeCelebrateDailyPlan, profile?.timezone, todayKey])

  const deleteTask = useCallback<PreviewDataValue['deleteTask']>(async (id) => {
    await deleteRecord('tasks', id)
    setTasks((previous) => previous.filter((task) => task.id !== id))
    setErrorState(null)
  }, [])

  const reorderTask = useCallback<PreviewDataValue['reorderTask']>(async (id, direction) => {
    const index = tasks.findIndex((task) => task.id === id)
    const nextIndex = index + direction
    if (index < 0 || nextIndex < 0 || nextIndex >= tasks.length) return
    const reordered = [...tasks]
    ;[reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]]
    const updated = reordered.map((task, order) => ({ ...task, order, updatedAt: nowIso() }))
    await saveRecords('tasks', updated)
    setTasks(updated)
    setErrorState(null)
  }, [tasks])

  const scheduledHabits = habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone))
  const todaysTasks = tasks.filter((task) => task.dueDate === todayKey)
  const value = useMemo<PreviewDataValue>(
    () => ({
      ready,
      error,
      habits,
      tasks,
      todayTasks: todaysTasks,
      completions,
      reflections,
      weeklyReflections,
      monthlyReflections,
      milestones,
      companionProfile,
      companionMemories,
      companionInteractions,
      companionEvents,
      companionTutorials,
      progressionProfile,
      rewardTransactions,
      levelHistory,
      userUnlocks,
      userQuests,
      worldLayout,
      userAchievements,
      celebrationHistory,
      profile,
      todayKey,
      completedHabits: scheduledHabits.filter((habit) =>
        completions.some((item) => item.habitId === habit.id && item.scheduledDate === todayKey && item.status === 'completed'),
      ).length,
      totalHabits: scheduledHabits.length,
      completedTasks: todaysTasks.filter((task) => task.status === 'completed').length,
      totalTasks: todaysTasks.length,
      toggleHabit,
      recordHabit,
      undoHabit,
      saveHabit,
      archiveHabit,
      reorderHabit,
      saveTask,
      toggleTask,
      deleteTask,
      reorderTask,
      saveProfile,
      saveReflection,
      saveWeeklyReflection,
      saveMonthlyReflection,
      deleteReflection,
      updateCompanionProfile,
      resetCompanion,
      emitCompanionEvent,
      dismissCompanionInteraction,
      deleteCompanionMemory,
      clearCompanionMemory,
      clearCompanionHistory,
      saveCompanionTutorial,
      deleteCompanionTutorial,
      resetCompanionTutorials,
      setProgressionQuestsEnabled,
      activateProgressionQuest,
      dismissProgressionQuest,
      saveWorldLayout,
      setRewardEquipped,
      dismissCelebration,
      refresh,
      setError: setErrorState,
    }),
    [
      ready, error, habits, tasks, todaysTasks, completions, reflections, weeklyReflections, monthlyReflections,
      milestones, companionProfile, companionMemories, companionInteractions, companionEvents, companionTutorials,
      progressionProfile, rewardTransactions, levelHistory, userUnlocks, userQuests, worldLayout, userAchievements,
      celebrationHistory,
      profile, todayKey, scheduledHabits,
      toggleHabit, recordHabit, undoHabit, saveHabit, archiveHabit, reorderHabit,
      saveTask, toggleTask, deleteTask, reorderTask, saveProfile, saveReflection, saveWeeklyReflection,
      saveMonthlyReflection, deleteReflection, updateCompanionProfile, resetCompanion, emitCompanionEvent,
      dismissCompanionInteraction, deleteCompanionMemory, clearCompanionMemory, clearCompanionHistory,
      saveCompanionTutorial, deleteCompanionTutorial, resetCompanionTutorials, setProgressionQuestsEnabled,
      activateProgressionQuest, dismissProgressionQuest, saveWorldLayout, setRewardEquipped, dismissCelebration, refresh,
    ],
  )

  return <PreviewDataContext.Provider value={value}>{children}</PreviewDataContext.Provider>
}
