import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowRight, CalendarDays, Check, ListChecks, Plus, X } from 'lucide-react'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { ProgressRing } from '../components/ui/ProgressRing'
import { SectionHeader } from '../components/ui/SectionHeader'
import { CompanionMoment } from '../components/companion/CompanionMoment'
import { Companion } from '../components/companion/Companion'
import type { CompanionMood } from '../components/companion/moods'
import { HabitCard } from '../components/habits/HabitCard'
import { TaskCard } from '../components/habits/TaskCard'
import { HabitFormDialog } from '../components/habits/HabitFormDialog'
import { TaskFormDialog } from '../components/habits/TaskFormDialog'
import { HabitNoteSheet, HabitProgressSheet } from '../components/habits/HabitSheets'
import { ConfirmSheet } from '../components/ui/ConfirmSheet'
import { useMediaQuery } from '../hooks/useMediaQuery'
import { usePreviewData } from '../state/preview-data'
import { useNow } from '../hooks/useNow'
import { isHabitScheduledOn } from '../domain/habits/scheduling'
import { getHabitCompletionAction } from '../domain/habits/progress'
import type { DailyReflection, Habit, Task } from '../domain/habits/types'
import type { ReflectionDraft } from '../state/preview-data'

function latestBy<T extends { id: string; createdAt: string }>(items: readonly T[]): T | undefined {
  let best: T | undefined
  for (const item of items) if (!best || item.createdAt > best.createdAt) best = item
  return best
}

const HERO_STARS = [
  { top: '12%', left: '18%', size: 3, delay: '0s' },
  { top: '8%', left: '42%', size: 2, delay: '-1.5s' },
  { top: '20%', left: '62%', size: 3, delay: '-0.6s' },
  { top: '14%', left: '78%', size: 2, delay: '-2.4s' },
  { top: '26%', left: '30%', size: 2, delay: '-3.1s' },
  { top: '6%', left: '88%', size: 3, delay: '-1.9s' },
  { top: '30%', left: '8%', size: 2, delay: '-2.8s' },
  { top: '10%', left: '55%', size: 2, delay: '-0.3s' },
] as const

function currentGreeting(now: Date, timeZone?: string) {
  const hour = Number(new Intl.DateTimeFormat('en', { hour: '2-digit', hourCycle: 'h23', timeZone }).format(now))
  if (hour >= 5 && hour < 12) return 'Good morning'
  if (hour >= 12 && hour < 17) return 'Good afternoon'
  if (hour >= 17 && hour < 20) return 'Good evening'
  return 'Good night'
}

function DailyReflectionCard({
  existing,
  onSave,
}: {
  existing?: DailyReflection
  onSave: (draft: ReflectionDraft) => Promise<void>
}) {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const [biggestWin, setBiggestWin] = useState(existing?.biggestWin ?? '')
  const [improvement, setImprovement] = useState(existing?.improvement ?? '')
  const [gratitude, setGratitude] = useState(existing?.gratitude ?? '')
  const [saved, setSaved] = useState(Boolean(existing))
  const [error, setError] = useState<string | null>(null)
  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError(null)
    try {
      await onSave({ biggestWin, improvement, gratitude })
      setSaved(true)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save this reflection.')
    }
  }

  return (
    <Card radius="lg" padding="lg" className="daily-reflection">
      <div><p className="eyebrow">A moment to notice</p><h2 className="section-title">Today, noticed.</h2></div>
      {saved ? <p role="status">Saved on this device.</p> : <p className="form-hint">Optional. One line is plenty.</p>}
      <form className="data-form" onSubmit={submit}>
        <label className="data-field"><span>Biggest win <small>(optional)</small></span><textarea rows={2} value={biggestWin} onChange={(event) => setBiggestWin(event.target.value)} /></label>
        <details className="reflection-more" open={!isMobile}>
          <summary>Add a little more</summary>
          <div className="data-form__row reflection-more__row">
            <label className="data-field"><span>Something to adjust <small>(optional)</small></span><textarea rows={2} value={improvement} onChange={(event) => setImprovement(event.target.value)} /></label>
            <label className="data-field"><span>Something you appreciated <small>(optional)</small></span><textarea rows={2} value={gratitude} onChange={(event) => setGratitude(event.target.value)} /></label>
          </div>
        </details>
        {error && <p className="form-error" role="alert">{error}</p>}
        <Button variant="secondary" size="sm" type="submit">{saved ? 'Update reflection' : 'Save reflection'}</Button>
      </form>
    </Card>
  )
}

export function HomePage() {
  const now = useNow()
  const {
    ready, setError, habits, tasks, todayTasks, completions, profile, todayKey,
    completedHabits, totalHabits, completedTasks, totalTasks,
    toggleHabit, toggleTask, saveHabit, saveTask, deleteTask, reorderTask,
    recordHabit, undoHabit, reflections, saveReflection,
    companionProfile, companionInteractions, rewardTransactions, dismissCompanionInteraction,
  } = usePreviewData()
  const [habitDialog, setHabitDialog] = useState(false)
  const [taskDialog, setTaskDialog] = useState(false)
  const [editingTask, setEditingTask] = useState<Task | undefined>()
  const [editingHabit, setEditingHabit] = useState<Habit | undefined>()
  const [progressHabit, setProgressHabit] = useState<Habit | undefined>()
  const [noteHabit, setNoteHabit] = useState<Habit | undefined>()
  const [deletingTask, setDeletingTask] = useState<Task | undefined>()
  const [heroBubble, setHeroBubble] = useState<{ key: string; message: string; mood: CompanionMood; interactionId?: string } | null>(null)
  const [heroXp, setHeroXp] = useState<{ key: string; amount: number } | null>(null)
  const [heroBurstMood, setHeroBurstMood] = useState<CompanionMood | null>(null)
  const heroPrimedRef = useRef(false)
  const heroSeenInteractionRef = useRef<string | null>(null)
  const heroSeenTxRef = useRef<string | null>(null)
  const heroBubbleTimerRef = useRef<number | undefined>(undefined)
  const heroBurstTimerRef = useRef<number | undefined>(undefined)
  const heroXpTimerRef = useRef<number | undefined>(undefined)

  const latestHeroInteraction = useMemo(() => latestBy(companionInteractions), [companionInteractions])
  const latestHeroTx = useMemo(() => latestBy(rewardTransactions), [rewardTransactions])

  useEffect(() => {
    if (!ready || heroPrimedRef.current) return
    heroPrimedRef.current = true
    heroSeenInteractionRef.current = latestHeroInteraction?.id ?? null
    heroSeenTxRef.current = latestHeroTx?.id ?? null
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready])

  useEffect(() => {
    if (!heroPrimedRef.current || !latestHeroInteraction) return
    if (heroSeenInteractionRef.current === latestHeroInteraction.id) return
    heroSeenInteractionRef.current = latestHeroInteraction.id
    if (latestHeroInteraction.dismissedAt) return
    window.clearTimeout(heroBubbleTimerRef.current)
    window.clearTimeout(heroBurstTimerRef.current)
    // oxlint-disable-next-line react/set-state-in-effect
    setHeroBurstMood(latestHeroInteraction.expression)
    // oxlint-disable-next-line react/set-state-in-effect
    setHeroBubble({ key: latestHeroInteraction.id, message: latestHeroInteraction.message, mood: latestHeroInteraction.expression, interactionId: latestHeroInteraction.id })
    heroBurstTimerRef.current = window.setTimeout(() => setHeroBurstMood(null), 2800)
    heroBubbleTimerRef.current = window.setTimeout(() => setHeroBubble(null), 6000)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestHeroInteraction])

  useEffect(() => {
    if (!heroPrimedRef.current || !latestHeroTx) return
    if (heroSeenTxRef.current === latestHeroTx.id) return
    heroSeenTxRef.current = latestHeroTx.id
    window.clearTimeout(heroXpTimerRef.current)
    window.clearTimeout(heroBurstTimerRef.current)
    if (latestHeroTx.amount > 0) {
      // oxlint-disable-next-line react/set-state-in-effect
      setHeroXp({ key: latestHeroTx.id, amount: latestHeroTx.amount })
      // oxlint-disable-next-line react/set-state-in-effect
      setHeroBurstMood('happy')
      heroXpTimerRef.current = window.setTimeout(() => setHeroXp(null), 2400)
      heroBurstTimerRef.current = window.setTimeout(() => setHeroBurstMood(null), 2800)
    } else if (latestHeroTx.amount < 0) {
      // oxlint-disable-next-line react/set-state-in-effect
      setHeroBurstMood('supportive')
      heroBurstTimerRef.current = window.setTimeout(() => setHeroBurstMood(null), 2000)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [latestHeroTx])

  useEffect(() => () => {
    window.clearTimeout(heroBubbleTimerRef.current)
    window.clearTimeout(heroBurstTimerRef.current)
    window.clearTimeout(heroXpTimerRef.current)
  }, [])

  const scheduledHabits = useMemo(
    () => habits.filter((habit) => isHabitScheduledOn(habit, todayKey, profile?.timezone)),
    [habits, todayKey, profile?.timezone],
  )
  const upcomingTasks = tasks.filter((task) => task.dueDate > todayKey).sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const overdueTasks = tasks.filter((task) => task.dueDate < todayKey && task.status === 'active').sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  const remaining = Math.max(totalHabits - completedHabits, 0) + Math.max(totalTasks - completedTasks, 0)
  const habitRate = totalHabits ? completedHabits / totalHabits : 0
  const taskRate = totalTasks ? completedTasks / totalTasks : 0
  const activeRates = [totalHabits ? habitRate : null, totalTasks ? taskRate : null].filter((value): value is number => value !== null)
  const overallProgress = activeRates.length ? Math.round(activeRates.reduce((sum, value) => sum + value, 0) / activeRates.length * 100) : 0
  const allDone = remaining === 0 && totalHabits + totalTasks > 0
  const greeting = currentGreeting(now, profile?.timezone)
  const name = profile?.displayName?.trim()
  const heroTitle = `${greeting}${name ? `, ${name}` : ''}.`
  const companionMessage =
    allDone ? 'Plan complete — look at you!' :
      completedHabits + completedTasks === 0 ? 'Welcome. Start small today.' :
        completedHabits + completedTasks === 1 ? 'First win of the day!' :
          'Another small win.'
  const firstCompletedHabit = scheduledHabits.find((habit) =>
    completions.some((record) => record.habitId === habit.id && record.scheduledDate === todayKey && record.status === 'completed'),
  )
  const firstCompletedTask = todayTasks.find((task) => task.status === 'completed')
  const biggestWin = firstCompletedHabit
    ? `Kept ${firstCompletedHabit.name}`
    : firstCompletedTask
      ? `Finished ${firstCompletedTask.title}`
      : null
  const heroHour = Number(new Intl.DateTimeFormat('en', { hour: '2-digit', hourCycle: 'h23', timeZone: profile?.timezone }).format(now))
  const heroMood: CompanionMood = heroBubble?.mood ?? heroBurstMood
    ?? (allDone ? 'celebrating' : completedHabits + completedTasks > 0 ? 'happy' : heroHour >= 21 || heroHour < 5 ? 'sleepy' : 'idle')
  const companionName = companionProfile.name || 'Momo'
  const dismissHeroBubble = () => {
    window.clearTimeout(heroBubbleTimerRef.current)
    setHeroBubble(null)
    if (heroBubble?.interactionId) {
      void dismissCompanionInteraction(heroBubble.interactionId).catch((cause: unknown) =>
        setError(cause instanceof Error ? cause.message : 'Could not dismiss that message.'))
    }
  }
  const toggleHeroMomo = () => {
    if (heroBubble) {
      dismissHeroBubble()
      return
    }
    if (companionProfile.interactionSettings.muted) return
    if (latestHeroInteraction && !latestHeroInteraction.dismissedAt) {
      window.clearTimeout(heroBubbleTimerRef.current)
      setHeroBubble({ key: `tap:${latestHeroInteraction.id}:${Date.now()}`, message: latestHeroInteraction.message, mood: latestHeroInteraction.expression, interactionId: latestHeroInteraction.id })
      heroBubbleTimerRef.current = window.setTimeout(() => setHeroBubble(null), 6000)
      return
    }
    window.clearTimeout(heroBubbleTimerRef.current)
    setHeroBubble({ key: `tap:home:${Date.now()}`, message: companionMessage, mood: allDone ? 'celebrating' : completedHabits + completedTasks ? 'happy' : 'idle' })
    heroBubbleTimerRef.current = window.setTimeout(() => setHeroBubble(null), 6000)
  }

  const editHabit = (habit: Habit) => {
    setEditingHabit(habit)
    setHabitDialog(true)
  }
  const closeHabitDialog = () => {
    setHabitDialog(false)
    setEditingHabit(undefined)
  }
  const editTask = (task: Task) => {
    setEditingTask(task)
    setTaskDialog(true)
  }
  const closeTaskDialog = () => {
    setTaskDialog(false)
    setEditingTask(undefined)
  }
  const completeHabit = async (id: string) => {
    const habit = habits.find((item) => item.id === id)
    if (!habit) return
    const record = completions.find((item) => item.habitId === id && item.scheduledDate === todayKey)
    try {
      if (getHabitCompletionAction(record?.status) === 'undo') {
        await toggleHabit(id)
      } else if (habit.trackingType === 'binary') {
        await recordHabit(id, 'completed')
      } else {
        setProgressHabit(habit)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const saveProgress = async (habit: Habit, value: number) => {
    setProgressHabit(undefined)
    if (!Number.isFinite(value) || value < 0) {
      setError('Progress must be a non-negative number.')
      return
    }
    try {
      await recordHabit(habit.id, value >= (habit.targetValue ?? 1) ? 'completed' : 'partial', value)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this habit.')
    }
  }
  const skipHabit = async (habit: Habit) => {
    try {
      const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
      if (record?.status === 'skipped') await undoHabit(habit.id)
      else await recordHabit(habit.id, 'skipped')
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not skip this habit.')
    }
  }
  const editHabitNote = (habit: Habit) => setNoteHabit(habit)
  const saveHabitNote = async (habit: Habit, note: string) => {
    setNoteHabit(undefined)
    const record = completions.find((item) => item.habitId === habit.id && item.scheduledDate === todayKey)
    try { await recordHabit(habit.id, record?.status ?? 'completed', record?.actualValue, note) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not save the note.')
    }
  }
  const completeTask = async (id: string) => {
    try { await toggleTask(id) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not update this task.')
    }
  }
  const moveTask = async (id: string, direction: -1 | 1) => {
    try { await reorderTask(id, direction) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not reorder your tasks.')
    }
  }
  const removeTask = (task: Task) => setDeletingTask(task)
  const confirmRemoveTask = async () => {
    if (!deletingTask) return
    try { await deleteTask(deletingTask.id) } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not delete this task.')
    }
  }

  if (!ready) {
    return <div className="page"><Card padding="lg"><p role="status">Opening your local ToDoom data…</p></Card></div>
  }

  return (
    <div className="page home-page">
      <section className="home-hero" aria-label="Today at a glance">
        <div className="home-hero__scene">
          {HERO_STARS.map((star) => (
            <span key={`${star.top}-${star.left}`} className="home-hero__star" style={{ top: star.top, left: star.left, width: star.size, height: star.size, animationDelay: star.delay }} aria-hidden="true" />
          ))}
          <div className="home-hero__orb" aria-hidden="true">
            <span className="home-hero__crater home-hero__crater--1" />
            <span className="home-hero__crater home-hero__crater--2" />
            <span className="home-hero__crater home-hero__crater--3" />
          </div>
          <span className="home-hero__cloud home-hero__cloud--1" aria-hidden="true" />
          <span className="home-hero__cloud home-hero__cloud--2" aria-hidden="true" />
          <svg className="home-hero__birds" viewBox="0 0 48 16" width="44" height="15" aria-hidden="true">
            <path d="M2 10 Q7 4 12 10 Q17 4 22 10" fill="none" strokeWidth="2" strokeLinecap="round" />
            <path d="M26 6 Q30 1 34 6 Q38 1 42 6" fill="none" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <svg className="home-hero__hills" viewBox="0 0 375 170" preserveAspectRatio="none" aria-hidden="true">
            <path className="home-hero__hill--back" d="M0 80 C60 60 120 88 190 72 C260 56 320 78 375 64 L375 170 L0 170 Z" />
            <path className="home-hero__hill--mid" d="M0 106 C70 90 140 114 210 100 C280 86 330 106 375 94 L375 170 L0 170 Z" />
            <path className="home-hero__hill--front" d="M0 134 C80 120 170 142 250 128 C310 118 350 132 375 126 L375 170 L0 170 Z" />
            <g className="home-hero__tree">
              <rect x="34" y="106" width="5" height="20" rx="2" />
              <circle cx="36" cy="98" r="13" />
              <circle cx="26" cy="106" r="9" />
              <circle cx="47" cy="105" r="10" />
            </g>
            <g className="home-hero__tree home-hero__tree--small">
              <rect x="223" y="84" width="4" height="15" rx="2" />
              <circle cx="225" cy="77" r="10" />
              <circle cx="216" cy="84" r="7" />
            </g>
            <circle className="home-hero__flower" cx="88" cy="148" r="2.4" />
            <circle className="home-hero__flower" cx="150" cy="156" r="2" />
            <circle className="home-hero__flower" cx="232" cy="146" r="2.4" />
            <circle className="home-hero__flower" cx="292" cy="154" r="2" />
          </svg>
          <span className="home-hero__firefly home-hero__firefly--1" aria-hidden="true" />
          <span className="home-hero__firefly home-hero__firefly--2" aria-hidden="true" />
          <span className="home-hero__firefly home-hero__firefly--3" aria-hidden="true" />

          <div className="home-hero__text">
            <p className="eyebrow home-hero__date">{new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: profile?.timezone }).format(now)}</p>
            <h1 className="home-hero__title">{heroTitle}</h1>
            <p className="home-hero__sub" aria-live="polite">
              {allDone ? 'Plan complete. Enjoy it.' : remaining ? `${remaining} to go — pick one.` : 'Open day — pick one small thing.'}
            </p>
          </div>

          {heroBubble && (
            <div className="home-hero__bubble" role="status">
              <p aria-live="polite">{heroBubble.message}</p>
              <button type="button" className="home-hero__bubble-dismiss" onClick={dismissHeroBubble} aria-label={`Dismiss message from ${companionName}`}>
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          )}
          {heroXp && companionProfile.interactionSettings.animationsEnabled && (
            <span key={heroXp.key} className="home-hero__xp" aria-hidden="true">+{heroXp.amount} XP</span>
          )}
          <button
            type="button"
            className="home-hero__momo"
            onClick={toggleHeroMomo}
            aria-label={heroBubble ? `Hide ${companionName}'s message` : `Ask ${companionName}`}
            aria-expanded={Boolean(heroBubble)}
          >
            <Companion mood={heroMood} size="lg" characterId={companionProfile.characterId} appearance={companionProfile.appearance} animated={companionProfile.interactionSettings.animationsEnabled} alt="" />
          </button>

          <div className="home-hero__progress">
            <ProgressRing value={overallProgress} max={100} size={62} stroke={7} label={`Overall daily progress ${overallProgress} percent`}>
              <span className="home-hero__ring-value tabular">{overallProgress}%</span>
            </ProgressRing>
            <div className="home-hero__stats">
              <p><span className="home-hero__stat-dot home-hero__stat-dot--habits" aria-hidden="true" /><strong className="tabular">{completedHabits}/{totalHabits}</strong><span>habits</span></p>
              <p><span className="home-hero__stat-dot home-hero__stat-dot--tasks" aria-hidden="true" /><strong className="tabular">{completedTasks}/{totalTasks}</strong><span>tasks</span></p>
            </div>
          </div>
        </div>

        <div className="home-hero__actions">
          <Button variant="primary" iconLeft={<Plus size={16} />} onClick={() => setHabitDialog(true)}>Add habit</Button>
          <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setTaskDialog(true)}>Add task</Button>
        </div>
      </section>

      <header className="home-greeting">
        <div className="home-greeting__text">
          <p className="eyebrow">{new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', timeZone: profile?.timezone }).format(now)}</p>
          <h1 className="hero-title">{heroTitle}</h1>
          <p className="home-greeting__sub m-hide">Become someone you’re proud of — one small, steady step at a time.</p>
        </div>
        <div className="home-greeting__companion">
          <CompanionMoment mood={allDone ? 'celebrating' : completedHabits + completedTasks ? 'happy' : 'idle'} message={companionMessage} detail="A small step is enough to begin." dismissLabel="Dismiss greeting from Momo" className="home-moment" />
        </div>
      </header>

      <Card variant="primary" radius="lg" padding="lg" className="home-overview">
        <ProgressRing value={overallProgress} max={100} size={108} stroke={10} label={`Overall daily progress ${overallProgress} percent`}>
          <span className="home-overview__ring-value tabular">{overallProgress}%</span>
          <span className="home-overview__ring-label">overall</span>
        </ProgressRing>
        <div className="home-overview__body">
          <p className="eyebrow">Today’s progress</p>
          <h2 className="section-title">{completedHabits} of {totalHabits} habits · {completedTasks} of {totalTasks} tasks</h2>
          <p className="home-overview__note" aria-live="polite">
            {allDone ? 'Plan complete. Enjoy it.' : remaining ? `${remaining} to go — pick one.` : 'Open day — pick one small thing.'}
          </p>
          <p className="home-overview__note home-overview__explain m-hide">Overall = the average of habit and task completion rates, with each group weighted equally. There are {totalHabits + totalTasks} planned activities today.</p>
          <div className="home-overview__meta m-hide">
            <Badge tone="success" icon={<Check size={12} />}>{completedHabits}/{totalHabits} habits</Badge>
            <Badge tone="info" icon={<ListChecks size={12} />}>{completedTasks}/{totalTasks} tasks</Badge>
            {biggestWin && <Badge tone="primary">{biggestWin}</Badge>}
          </div>
          <div className="home-overview__actions m-hide">
            <ButtonLink to="/habits" variant="primary" size="md" iconRight={<ArrowRight size={16} />}>Manage habits</ButtonLink>
            <ButtonLink to="/calendar" variant="ghost" size="md" iconLeft={<CalendarDays size={16} />}>Habit calendar</ButtonLink>
          </div>
        </div>
      </Card>

      <div className="home-quick-actions">
        <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setHabitDialog(true)}>Add habit</Button>
        <Button variant="secondary" iconLeft={<Plus size={16} />} onClick={() => setTaskDialog(true)}>Add task</Button>
      </div>

      <div className="home-columns">
        <section className="home-col" aria-labelledby="home-habits-title">
          <SectionHeader
            id="home-habits-title"
            eyebrow="Today"
            title="Habits to keep"
            description="Only routines scheduled for today appear here."
            action={<ButtonLink to="/habits" variant="ghost" size="sm" iconRight={<ArrowRight size={15} />}>All habits</ButtonLink>}
          />
          {scheduledHabits.length ? (
            <div className="habit-grid">
              {scheduledHabits.slice(0, 4).map((habit) => (
                <HabitCard key={habit.id} habit={habit} onToggle={completeHabit} completions={completions} todayKey={todayKey} timeZone={profile?.timezone} onEdit={editHabit} onSkip={skipHabit} onNote={editHabitNote} />
              ))}
            </div>
          ) : (
            <Card padding="lg" className="home-empty">
              <h3>{habits.length ? 'A lighter day by design' : 'Start with one small promise'}</h3>
              <p>{habits.length ? 'None of your active habits are scheduled today.' : 'Choose a tiny action that fits the person you want to become.'}</p>
              <Button variant="soft" size="sm" onClick={() => setHabitDialog(true)}>Create your first habit</Button>
            </Card>
          )}
        </section>

        <div className="home-col home-col--side">
          <section className="home-col__block" aria-labelledby="home-tasks-title">
            <SectionHeader
              id="home-tasks-title"
              title="Today’s tasks"
              description={`${completedTasks} of ${totalTasks} complete. One-time tasks stay separate from your habits.`}
              action={<Button variant="ghost" size="sm" iconLeft={<Plus size={15} />} onClick={() => setTaskDialog(true)}>Add task</Button>}
            />
            {todayTasks.length ? (
              <div className="task-list">
                {todayTasks.map((task) => <TaskCard key={task.id} task={task} onToggle={completeTask} onEdit={editTask} onDelete={removeTask} onMove={(item, direction) => void moveTask(item.id, direction)} />)}
              </div>
            ) : (
              <Card padding="md" className="home-empty"><p>No one-time tasks planned for today.</p><Button variant="soft" size="sm" onClick={() => setTaskDialog(true)}>Add a task</Button></Card>
            )}
          </section>
          {(overdueTasks.length > 0 || upcomingTasks.length > 0) && (
            <section className="home-col__block" aria-labelledby="upcoming-tasks-title">
              <SectionHeader id="upcoming-tasks-title" title="Coming up" description="One-time tasks you can reschedule whenever plans change." />
              <div className="task-list">
                {[...overdueTasks, ...upcomingTasks].slice(0, 5).map((task) => <TaskCard key={task.id} task={task} onToggle={completeTask} onEdit={editTask} onDelete={removeTask} onMove={(item, direction) => void moveTask(item.id, direction)} />)}
              </div>
            </section>
          )}
        </div>
      </div>

      {allDone && (
        <DailyReflectionCard
          existing={reflections.find((reflection) => reflection.date === todayKey)}
          onSave={(draft) => saveReflection(draft, todayKey)}
        />
      )}

      {progressHabit && (
        <HabitProgressSheet
          habit={progressHabit}
          currentValue={completions.find((item) => item.habitId === progressHabit.id && item.scheduledDate === todayKey)?.actualValue}
          onClose={() => setProgressHabit(undefined)}
          onSave={(value) => void saveProgress(progressHabit, value)}
        />
      )}
      {noteHabit && (
        <HabitNoteSheet
          habit={noteHabit}
          initialNote={completions.find((item) => item.habitId === noteHabit.id && item.scheduledDate === todayKey)?.notes ?? ''}
          onClose={() => setNoteHabit(undefined)}
          onSave={(note) => void saveHabitNote(noteHabit, note)}
        />
      )}
      <ConfirmSheet
        open={Boolean(deletingTask)}
        title="Delete this task?"
        message={deletingTask ? `“${deletingTask.title}” will be removed. This can’t be undone.` : ''}
        confirmLabel="Delete"
        destructive
        onClose={() => setDeletingTask(undefined)}
        onConfirm={() => void confirmRemoveTask()}
      />
      {habitDialog && <HabitFormDialog key={editingHabit?.id ?? 'new'} open onClose={closeHabitDialog} onSave={saveHabit} todayKey={todayKey} habit={editingHabit} />}
      {taskDialog && <TaskFormDialog key={editingTask?.id ?? 'new'} open onClose={closeTaskDialog} onSave={saveTask} todayKey={todayKey} task={editingTask} />}
    </div>
  )
}
