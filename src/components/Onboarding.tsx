import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { ShieldCheck, Sparkles, WifiOff } from 'lucide-react'
import { useApp } from '../context/AppContext'

export function Onboarding() {
  const { seedIfEmpty, updateSettings } = useApp()

  const handleStart = async (withSeeds: boolean) => {
    if (withSeeds) {
      await seedIfEmpty()
    } else {
      await updateSettings({ onboardingComplete: true })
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
            <img src="/icons/icon-512.png" alt="" width="68" height="68" />
          </div>
        </header>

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

        <div className="onboarding-actions">
          <button
            type="button"
            onClick={() => void handleStart(true)}
            className="onboarding-primary"
          >
            Start with 5 starter habits
          </button>
          <button
            type="button"
            onClick={() => void handleStart(false)}
            className="onboarding-secondary"
          >
            I&apos;ll build my own
          </button>
        </div>

        <p className="onboarding-footnote">
          Link Google later in Settings to back up your data.
        </p>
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
