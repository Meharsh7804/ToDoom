import { useMemo, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, Sparkles } from 'lucide-react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { HABIT_LIBRARY } from '../data/habit-library'
import type { HabitCategory } from '../domain/habits/types'
import { usePreviewData } from '../state/preview-data'
import type { HabitDraft } from '../state/preview-data'
import { localDateKey } from '../domain/habits/scheduling'
import { Companion } from '../components/companion/Companion'
import { useMediaQuery } from '../hooks/useMediaQuery'

const LIFE_AREAS = [
  'Physical Health',
  'Mental Wellbeing',
  'Learning & Knowledge',
  'Career & Productivity',
  'Discipline & Consistency',
  'Relationships & Social Life',
  'Financial Discipline',
  'Creativity & Hobbies',
  'Personal Development',
]
const GOAL_SUGGESTIONS = [
  'Become physically fitter',
  'Develop a reading habit',
  'Improve technical skills',
  'Become more disciplined',
  'Improve sleep consistency',
  'Reduce unnecessary screen time',
]
const COMMITMENTS = [10, 20, 30, 45, 60]

function categoryForArea(area: string): HabitCategory | null {
  if (area.startsWith('Physical')) return 'Health'
  if (area.startsWith('Mental')) return 'Wellbeing'
  if (area.startsWith('Learning')) return 'Learning'
  if (area.startsWith('Career')) return 'Career'
  if (area.startsWith('Discipline')) return 'Discipline'
  if (area.startsWith('Relationships')) return 'Relationships'
  if (area.startsWith('Financial')) return 'Finance'
  if (area.startsWith('Creativity')) return 'Creativity'
  return area === 'Personal Development' ? 'Personal Development' : null
}

export function OnboardingPage() {
  const isMobile = useMediaQuery('(max-width: 767px)')
  const { profile, saveProfile, saveHabit, habits, companionProfile, setError, error } = usePreviewData()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editing = searchParams.get('edit') === '1'
  const [step, setStep] = useState(editing ? 1 : 0)
  const [name, setName] = useState(profile?.displayName ?? '')
  const [avatarInitials, setAvatarInitials] = useState(profile?.avatarInitials ?? '')
  const [timezone, setTimezone] = useState(profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone)
  const [areas, setAreas] = useState<string[]>(profile?.lifeAreas ?? [])
  const [goals, setGoals] = useState<string[]>(profile?.goals ?? [])
  const [customGoal, setCustomGoal] = useState('')
  const [wakeTime, setWakeTime] = useState(profile?.wakeTime ?? '07:00')
  const [sleepTime, setSleepTime] = useState(profile?.sleepTime ?? '22:30')
  const [workoutTime, setWorkoutTime] = useState(profile?.workoutTime ?? '')
  const [availableMinutes, setAvailableMinutes] = useState(profile?.availableMinutes ?? 20)
  const [commitment, setCommitment] = useState(profile?.dailyCommitment ?? 20)
  const [selectedRecommendations, setSelectedRecommendations] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const recommendations = useMemo(() => {
    const categories = new Set(areas.map(categoryForArea).filter((item): item is HabitCategory => item !== null))
    return HABIT_LIBRARY.filter((item) => categories.has(item.category)).slice(0, 8)
  }, [areas])

  const toggle = (values: string[], value: string, setValues: (next: string[]) => void) => {
    setValues(values.includes(value) ? values.filter((item) => item !== value) : [...values, value])
  }

  const addGoal = (goal: string) => {
    const next = goal.trim()
    if (next && !goals.includes(next)) setGoals([...goals, next])
    setCustomGoal('')
  }

  const complete = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (step < 4) {
      setStep(step + 1)
      return
    }
    setSaving(true)
    try {
      await saveProfile({
        displayName: name.trim(),
        avatarInitials: avatarInitials.trim() || name.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2),
        timezone,
        lifeAreas: areas,
        goals,
        wakeTime,
        sleepTime,
        workoutTime: workoutTime || undefined,
        availableMinutes,
        dailyCommitment: commitment,
        onboardingCompletedAt: new Date().toISOString(),
      })
      for (const recommendation of recommendations.filter((item) => selectedRecommendations.includes(item.name))) {
        if (habits.some((habit) => habit.name.toLowerCase() === recommendation.name.toLowerCase())) continue
        const todayKey = localDateKey(new Date(), timezone)
        const draft: HabitDraft = {
          name: recommendation.name,
          description: recommendation.description,
          category: recommendation.category,
          identityGoal: recommendation.identityGoal,
          trigger: recommendation.trigger,
          stacking: '',
          minimumAction: recommendation.minimumAction,
          targetAction: recommendation.targetAction,
          starterAction: recommendation.starterAction,
          expectedDuration: recommendation.expectedDuration,
          trackingType: 'binary',
          schedule: { frequency: 'daily', weekdays: [], weeklyTarget: 7, startDate: todayKey },
          preferredTime: recommendation.preferredTime,
          customTime: undefined,
          reminder: { enabled: false },
          status: 'active',
          pausedPeriods: [],
        }
        await saveHabit(draft)
      }
      navigate('/home', { replace: true })
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : 'Could not save your setup.'
      setError(message)
    } finally {
      setSaving(false)
    }
  }

  const titles = ['Welcome', 'A little about you', 'What matters to you?', 'A rhythm that fits', 'Gentle starting points']

  return (
    <div className="page onboarding-page">
      <header className="onboarding-brand">
        <span className="onboarding-brand__icon"><Sparkles size={20} /></span>
        <div><p className="eyebrow">ToDoom · Your private space</p><h1 className="page-title">{titles[step]}</h1></div>
      </header>
      <div className="onboarding-progress" aria-label={`Step ${step + 1} of ${titles.length}`}>
        {titles.map((title, index) => <span key={title} data-current={index === step} data-complete={index < step} />)}
      </div>
      <Card radius="lg" padding="lg" className="onboarding-card">
        {error && <p className="form-error" role="alert">{error}</p>}
        <form className="data-form" onSubmit={complete}>
          {step === 0 && (
            <div className="onboarding-welcome">
              <Companion mood="happy" size="lg" characterId={companionProfile.characterId} appearance={companionProfile.appearance} animated={companionProfile.interactionSettings.animationsEnabled} alt="" />
              <p className="eyebrow">A calmer way to grow</p>
              <h2>Become someone you’re proud of.</h2>
              <p>Small routines, a plan for today, progress you can feel. Private — on this device.</p>
              <Button variant="primary" type="submit" iconRight={<ArrowRight size={16} />}>Let’s begin</Button>
            </div>
          )}
          {step === 1 && (
            <>
              <label className="data-field"><span>What should we call you?</span><input required maxLength={60} value={name} onChange={(event) => setName(event.target.value)} autoFocus /></label>
              <details className="habit-form__details" open={!isMobile}>
                <summary>Timezone & initials (optional)</summary>
                <label className="data-field"><span>Timezone</span><select value={timezone} onChange={(event) => setTimezone(event.target.value)}>{Intl.supportedValuesOf('timeZone').map((zone) => <option key={zone}>{zone}</option>)}</select></label>
                <label className="data-field"><span>Avatar initials</span><input maxLength={3} value={avatarInitials || name.split(/\s+/).map((part) => part[0] ?? '').join('').slice(0, 2)} onChange={(event) => setAvatarInitials(event.target.value)} /></label>
              </details>
            </>
          )}
          {step === 2 && (
            <>
              <p className="form-hint">Choose any areas you would like to give attention to. You can change these later.</p>
              <div className="onboarding-choice-grid">
                {LIFE_AREAS.map((area) => <label key={area} className="onboarding-choice" data-selected={areas.includes(area)}><input type="checkbox" checked={areas.includes(area)} onChange={() => toggle(areas, area, setAreas)} /><span>{area}</span><Check size={15} /></label>)}
              </div>
              <p className="form-hint">Personal goals (optional)</p>
              <div className="onboarding-choice-grid onboarding-choice-grid--goals">
                {GOAL_SUGGESTIONS.map((goal) => <label key={goal} className="onboarding-choice" data-selected={goals.includes(goal)}><input type="checkbox" checked={goals.includes(goal)} onChange={() => toggle(goals, goal, setGoals)} /><span>{goal}</span><Check size={15} /></label>)}
              </div>
              <div className="data-form__row"><input aria-label="Custom goal" value={customGoal} onChange={(event) => setCustomGoal(event.target.value)} placeholder="Add a personal goal" /><Button variant="secondary" onClick={() => addGoal(customGoal)}>Add</Button></div>
              {goals.filter((goal) => !GOAL_SUGGESTIONS.includes(goal)).map((goal) => <button type="button" className="goal-pill" key={goal} onClick={() => setGoals(goals.filter((item) => item !== goal))}>{goal} ×</button>)}
            </>
          )}
          {step === 3 && (
            <>
              <p className="form-hint">Optional routine details help us suggest habits that suit your day.</p>
              <div className="data-form__row">
                <label className="data-field"><span>Typical wake-up</span><input type="time" value={wakeTime} onChange={(event) => setWakeTime(event.target.value)} /></label>
                <label className="data-field"><span>Typical sleep</span><input type="time" value={sleepTime} onChange={(event) => setSleepTime(event.target.value)} /></label>
              </div>
              <label className="data-field"><span>Preferred workout time</span><select value={workoutTime} onChange={(event) => setWorkoutTime(event.target.value)}><option value="">No preference</option><option>Morning</option><option>Afternoon</option><option>Evening</option></select></label>
              <label className="data-field"><span>Time available on a typical day: {availableMinutes} minutes</span><input type="range" min="5" max="120" step="5" value={availableMinutes} onChange={(event) => setAvailableMinutes(Number(event.target.value))} /></label>
              <p className="form-hint">How much time feels realistic for personal growth?</p>
              <div className="commitment-picker" role="group" aria-label="Daily personal growth commitment">
                {COMMITMENTS.map((minutes) => <button type="button" key={minutes} aria-pressed={commitment === minutes} onClick={() => setCommitment(minutes)}>{minutes === 60 ? '60+' : minutes} min</button>)}
              </div>
            </>
          )}
          {step === 4 && (
            <>
              <p className="form-hint">Pick any that feel useful, or skip this step. Recommendations are never activated without your choice.</p>
              {recommendations.length ? <div className="recommendation-picks">{recommendations.map((item) => (
                <label key={item.name} className="recommendation-pick" data-selected={selectedRecommendations.includes(item.name)}>
                  <input type="checkbox" checked={selectedRecommendations.includes(item.name)} onChange={() => toggle(selectedRecommendations, item.name, setSelectedRecommendations)} />
                  <span><strong>{item.name}</strong><small>{item.minimumAction} · about {item.expectedDuration} min</small></span><Check size={16} />
                </label>
              ))}</div> : <p className="form-hint">Select a life area to see suitable starting points. You can always create your own later.</p>}
              <p className="form-hint">You can edit any suggestion after setup. Starting small is a good plan.</p>
            </>
          )}
          <div className="onboarding-actions">
            {step > 0 && <Button variant="ghost" type="button" iconLeft={<ArrowLeft size={15} />} onClick={() => setStep(step - 1)}>Back</Button>}
            {step > 0 && <Button variant="primary" type="submit" disabled={saving} iconRight={step < 4 ? <ArrowRight size={15} /> : <Check size={15} />}>{saving ? 'Saving…' : step < 4 ? 'Continue' : editing ? 'Save preferences' : 'Build my day plan'}</Button>}
            {step === 4 && <Button variant="ghost" type="button" onClick={() => setSelectedRecommendations([])}>Skip suggestions</Button>}
          </div>
        </form>
      </Card>
    </div>
  )
}
