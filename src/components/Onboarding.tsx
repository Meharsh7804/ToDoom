import { motion } from 'framer-motion'
import { Sprout, Shield, WifiOff, Sparkles } from 'lucide-react'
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
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)] px-5 py-10 flex items-center justify-center">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: 'easeOut' }}
        className="w-full max-w-lg"
      >
        <div className="mb-8 flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)]">
            <Sprout size={26} />
          </div>
          <div>
            <p className="text-[11px] tracking-[0.22em] text-[var(--text-soft)] uppercase">Welcome to</p>
            <h1 className="font-display text-4xl font-semibold tracking-tight text-[var(--text)]">ToDoom</h1>
          </div>
        </div>

        <p className="font-display text-[28px] leading-[1.2] text-[var(--text)] mb-3">
          Hold the thread of your days.
        </p>
        <p className="text-[15px] leading-relaxed text-[var(--text-muted)] mb-8 max-w-md">
          A calm habit tracker that helps you show up, gently and consistently. No accounts, no paywalls — just you and the small things that matter.
        </p>

        <div className="space-y-3 mb-8">
          <Feature icon={<Sparkles size={18} />} title="One step to begin" desc="You're already signed in anonymously. Start tracking in seconds." />
          <Feature icon={<WifiOff size={18} />} title="Works offline" desc="Check in anywhere. Your data syncs when you're back online." />
          <Feature icon={<Shield size={18} />} title="Private by default" desc="Your habits stay on your device. Optionally link Google to back them up." />
        </div>

        <div className="space-y-3">
          <button
            onClick={() => handleStart(true)}
            className="w-full rounded-full bg-[var(--accent)] px-5 py-3.5 text-[13px] font-semibold text-[var(--accent-contrast)] transition-transform duration-150 active:scale-[0.98]"
          >
            Start with gentle defaults
          </button>
          <button
            onClick={() => handleStart(false)}
            className="w-full rounded-full border border-[var(--border)] px-5 py-3.5 text-[13px] font-medium text-[var(--text)] transition-colors hover:bg-[var(--surface-hover)] active:scale-[0.98]"
          >
            I'll build my own
          </button>
        </div>

        <p className="mt-6 text-center text-[12px] text-[var(--text-soft)]">
          You can link a Google account later in Settings to protect your data.
        </p>
      </motion.div>
    </div>
  )
}

function Feature({ icon, title, desc }: { icon: React.ReactNode; title: string; desc: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface)]/60 p-4">
      <div className="mt-0.5 flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-[var(--accent-soft)] text-[var(--accent)]">
        {icon}
      </div>
      <div>
        <p className="text-[14px] font-medium text-[var(--text)]">{title}</p>
        <p className="mt-0.5 text-[13px] leading-relaxed text-[var(--text-muted)]">{desc}</p>
      </div>
    </div>
  )
}
