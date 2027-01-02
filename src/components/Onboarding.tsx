import { useState, type FormEvent, type ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, ShieldCheck, Sparkles, WifiOff } from 'lucide-react'
import { useApp } from '../context/AppContext'

type OnboardingStep = 'name' | 'start'

export function Onboarding() {
  const { seedIfEmpty, updateSettings, settings } = useApp()
  const existingName = settings?.userName ?? ''
  const [step, setStep] = useState<OnboardingStep>('name')
  const [nameDraft, setNameDraft] = useState(existingName)
  const [submittedName, setSubmittedName] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  const displayName = existingName.trim()

  const goToStartStep = async (saveName: boolean) => {
    if (busy) return
    setError('')
    if (!saveName) {
      setSubmittedName(null)
      setStep('start')
      return
    }
    const nextName = nameDraft.trim()
    if (nextName === existingName.trim()) {
      setSubmittedName(nextName)
      setStep('start')
      return
    }
    setBusy(true)
    try {
      await updateSettings({ userName: nextName })
      setSubmittedName(nextName)
      setStep('start')
    } catch (saveError) {
      console.error('[onboarding] name save failed', saveError)
      setError('Could not save your name. Please try again, or skip for now.')
    } finally {
      setBusy(false)
    }
  }

  const handleNameSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void goToStartStep(true)
  }

  const handleStart = async (withSeeds: boolean) => {
    if (busy) return
    setBusy(true)
    setError('')
    const namePatch = submittedName !== null ? { userName: submittedName } : {}
    try {
      if (withSeeds) {
        await seedIfEmpty(namePatch)
      } else {
        await updateSettings({ ...namePatch, onboardingComplete: true })
      }
    } catch (startError) {
      console.error('[onboarding] start failed', startError)
      setError('Could not finish setup. Please try again.')
      setBusy(false)
    }
  }

  return (
    <div className="onboarding-shell">
      <motion.main
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55, ease: 'easeOut' }}
        className="onboarding-content"
      >
        <header className="onboarding-brand">
          <div className="onboarding-mark">
            <img src="/icons/icon-512.png" alt="" width={68} height={68} />
          </div>
        </header>

        {step === 'name' ? (
          <>
            <section className="onboarding-hero">
              <h1>
                <span>Better, every day</span>
              </h1>
              <p>
                Track what matters. Nothing else
              </p>
            </section>

            <div className="onboarding-features" aria-label="What ToDoom offers">
              <Feature icon={<Sparkles size={17} />} title="Start small" hint="Five to begin" />
              <Feature icon={<WifiOff size={17} />} title="Opens offline" hint="First launch online" />
              <Feature icon={<ShieldCheck size={17} />} title="Private by choice" hint="Google optional" />
            </div>

            <form className="onboarding-name-form" onSubmit={handleNameSubmit}>
              <div className="onboarding-name-field">
                <label htmlFor="onboarding-name" className="onboarding-name-label">
                  What should we call you?
                </label>
                <input
                  id="onboarding-name"
                  value={nameDraft}
                  onChange={(event) => setNameDraft(event.target.value)}
                  placeholder="Enter your name or nickname"
                  maxLength={40}
                  autoComplete="nickname"
                  enterKeyHint="done"
                  className="onboarding-name-input"
                />
                <p className="onboarding-name-hint">
                  Optional — used in your greeting. You can change it anytime.
                </p>
              </div>

              {error && (
                <p role="alert" className="onboarding-error">
                  {error}
                </p>
              )}

              <div className="onboarding-actions">
                <button
                  type="submit"
                  disabled={busy}
                  className="onboarding-primary"
                >
                  {busy ? 'Saving…' : 'Continue'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void goToStartStep(false)}
                  className="onboarding-skip"
                >
                  Skip for now
                </button>
              </div>
            </form>
          </>
        ) : (
          <>
            <section className="onboarding-hero onboarding-hero--start">
              <h1>
                <span>{displayName ? `Welcome, ${displayName}.` : 'Welcome.'}</span>
              </h1>
              <p>
                Choose how you&apos;d like to begin. You can change this anytime.
              </p>
            </section>

            {error && (
              <p role="alert" className="onboarding-error">
                {error}
              </p>
            )}

            <div className="onboarding-actions onboarding-actions--start">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleStart(true)}
                className="onboarding-primary"
              >
                {busy ? 'Preparing…' : 'Start with 5 starter habits'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleStart(false)}
                className="onboarding-secondary"
              >
                I&apos;ll build my own
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setError('')
                  setStep('name')
                }}
                className="onboarding-skip"
              >
                <ArrowLeft size={13} aria-hidden="true" /> Back
              </button>
            </div>

            <p className="onboarding-footnote">
              Link Google later in Settings to back up your data.
            </p>
          </>
        )}
      </motion.main>
    </div>
  )
}

function Feature({ icon, title, hint }: { icon: ReactNode; title: string; hint: string }) {
  return (
    <div className="onboarding-feature">
      <span className="onboarding-feature-icon" aria-hidden="true">{icon}</span>
      <span className="onboarding-feature-title">{title}</span>
      <span className="onboarding-feature-hint">{hint}</span>
    </div>
  )
}
