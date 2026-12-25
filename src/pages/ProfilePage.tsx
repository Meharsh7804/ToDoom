import { useId, useState } from 'react'
import {
  Accessibility,
  Bell,
  ChevronRight,
  Info,
  LifeBuoy,
  Pencil,
  ShieldCheck,
  Sparkles,
  type LucideIcon,
} from 'lucide-react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { FeatureNotice } from '../components/ui/FeatureNotice'
import { ResponsiveDialog } from '../components/ui/ResponsiveDialog'
import { SectionHeader } from '../components/ui/SectionHeader'
import { ThemeSelector } from '../components/theme/ThemeSelector'
import { Companion } from '../components/companion/Companion'
import {
  COMPANION_MOODS,
  COMPANION_MOOD_DESCRIPTIONS,
  COMPANION_MOOD_LABELS,
  type CompanionMood,
} from '../components/companion/moods'
import { USER } from '../data/mock'

interface NoticeContent {
  title: string
  description: string
  details?: readonly string[]
  badge?: string
}

interface SettingsRow {
  id: string
  label: string
  hint: string
  icon: LucideIcon
  notice: NoticeContent
}

const EDIT_PROFILE_NOTICE: NoticeContent = {
  title: 'Edit profile',
  description:
    'Profile editing arrives in Phase 1. Your name, avatar and tagline will be yours to change whenever you like.',
  details: [
    'Name, photo or initials, and a personal tagline',
    'Your timezone — so themes and reminders follow your day',
    'Nothing is shared anywhere without your say-so',
  ],
}

const SETTINGS_ROWS: readonly SettingsRow[] = [
  {
    id: 'notifications',
    label: 'Notifications & reminders',
    hint: 'Gentle nudges at the right moment',
    icon: Bell,
    notice: {
      title: 'Notifications & reminders',
      description:
        'Reminders aren’t part of Phase 0. When they arrive, they’ll follow your local time and the habits you choose — gentle, never guilt-driven.',
      details: [
        'One quiet nudge per habit, at the time you pick',
        'Quiet hours that match your sleep and your theme',
        'Everything optional, adjustable and off by default',
      ],
    },
  },
  {
    id: 'privacy',
    label: 'Privacy & data',
    hint: 'Your words stay yours',
    icon: ShieldCheck,
    notice: {
      title: 'Privacy & data',
      description:
        'There’s no account and no server in Phase 0 — sample data lives in this tab’s memory and disappears when you refresh or close it.',
      details: [
        'No trackers, no ads and no third-party analytics',
        'Only your theme preference is stored, and only in this browser',
        'In a later phase: export or delete everything in one tap',
      ],
    },
  },
  {
    id: 'accessibility',
    label: 'Accessibility & display',
    hint: 'Text size, motion and contrast',
    icon: Accessibility,
    notice: {
      title: 'Accessibility & display',
      description:
        'Reduced-motion preferences are respected today. More display controls are planned for a later phase.',
      details: [
        'Animations fade away when your system asks for reduced motion',
        'Colour contrast is validated for all four themes, including Night',
        'Coming later: larger text and a high-contrast option',
      ],
    },
  },
  {
    id: 'help',
    label: 'Help & support',
    hint: 'Questions, ideas, kind words',
    icon: LifeBuoy,
    notice: {
      title: 'Help & support',
      description:
        'Support isn’t wired up in Phase 0. This row is a preview of where help will live once ToDoom grows.',
      details: [
        'A short guided tour of habits, growth and rewards',
        'Answers to common questions about streaks and milestones',
        'A direct way to send feedback or report a problem',
      ],
    },
  },
  {
    id: 'about',
    label: 'About ToDoom',
    hint: 'Phase 0 · Design foundation',
    icon: Info,
    notice: {
      badge: 'Phase 0 · Version 0.1.0',
      title: 'About ToDoom',
      description:
        'ToDoom is a warm, personal growth companion — build habits, keep small promises, and become someone you’re proud of.',
      details: [
        'Phase 0: design foundation and application shell',
        'React, Vite and TypeScript — zero paid services, no backend',
        'Fonts are self-hosted (Manrope & Inter); Momo is drawn locally in SVG',
        'Theme preference is saved in this browser; everything else is sample data',
      ],
    },
  },
]

interface CompanionSettingsDialogProps {
  open: boolean
  onClose: () => void
  mood: CompanionMood
  onMoodChange: (mood: CompanionMood) => void
}

function CompanionSettingsDialog({ open, onClose, mood, onMoodChange }: CompanionSettingsDialogProps) {
  const groupName = useId()
  const labelId = useId()

  return (
    <ResponsiveDialog
      open={open}
      onClose={onClose}
      title="Companion settings"
      description="Momo is drawn locally from a small SVG — no downloads, no accounts. Pick a mood to preview it live."
      size="md"
      footer={
        <Button variant="primary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <div className="companion-settings">
        <div className="companion-preview">
          <Companion mood={mood} size="lg" alt={`Momo looking ${COMPANION_MOOD_LABELS[mood].toLowerCase()}`} />
          <span className="companion-preview__label">{COMPANION_MOOD_LABELS[mood]}</span>
          <p className="companion-preview__desc">{COMPANION_MOOD_DESCRIPTIONS[mood]}</p>
        </div>

        <div className="mood-picker" role="radiogroup" aria-labelledby={labelId}>
          <p id={labelId} className="eyebrow">
            Preview a mood
          </p>
          <div className="mood-picker__grid">
            {COMPANION_MOODS.map((option) => (
              <label key={option} className="mood-option" data-checked={mood === option}>
                <input
                  type="radio"
                  name={groupName}
                  value={option}
                  checked={mood === option}
                  onChange={() => onMoodChange(option)}
                  className="sr-only"
                />
                <span>{COMPANION_MOOD_LABELS[option]}</span>
              </label>
            ))}
          </div>
        </div>

        <p className="companion-settings__note">
          Momo’s artwork is intentionally replaceable: swap the local SVG and keep the same mood names. Choosing an
          illustrated style is planned for a later phase.
        </p>
      </div>
    </ResponsiveDialog>
  )
}

export function ProfilePage() {
  const [companionOpen, setCompanionOpen] = useState(false)
  const [mood, setMood] = useState<CompanionMood>('happy')
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [noticeOpen, setNoticeOpen] = useState(false)

  const openNotice = (content: NoticeContent) => {
    setNotice(content)
    setNoticeOpen(true)
  }

  return (
    <div className="page profile-page">
      <Card radius="lg" padding="lg" className="profile-hero">
        <div className="profile-hero__id">
          <Avatar name={USER.name} size="xl" />
          <div className="profile-hero__text">
            <p className="eyebrow">
              Profile · Day <span className="tabular">{USER.daysIn}</span>
            </p>
            <h1 className="page-title">{USER.name}</h1>
            <p className="profile-hero__tagline">{USER.tagline}</p>
          </div>
        </div>
        <div className="profile-hero__side">
          <div className="profile-hero__badges">
            <Badge tone="primary" icon={<Sparkles size={12} />}>
              {USER.level} · {USER.levelName}
            </Badge>
            <Badge tone="neutral">Phase 0 sample profile</Badge>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Pencil size={15} />}
            onClick={() => openNotice(EDIT_PROFILE_NOTICE)}
          >
            Edit profile
          </Button>
        </div>
      </Card>

      <Card radius="lg" padding="lg" className="card-stack">
        <SectionHeader
          id="profile-theme-title"
          eyebrow="Atmosphere"
          title="Theme & light"
          description="ToDoom follows your local time automatically — Morning, Afternoon, Evening and Night. Choose Auto, or pick the mood that fits you right now; your choice is remembered on this device."
        />
        <ThemeSelector />
      </Card>

      <Card radius="lg" padding="lg" className="companion-entry">
        <div className="companion-entry__mascot" aria-hidden="true">
          <Companion mood="happy" size="md" />
        </div>
        <div className="companion-entry__text">
          <p className="eyebrow">Your companion</p>
          <h2 id="profile-companion-title" className="section-title">
            Momo keeps you company
          </h2>
          <p className="companion-entry__desc">
            A small local presence with four moods — calm, cheerful, pondering and celebrating. Preview how Momo
            looks today; choosing an illustrated style arrives in a later phase.
          </p>
        </div>
        <Button
          variant="soft"
          size="md"
          iconLeft={<Sparkles size={15} />}
          onClick={() => setCompanionOpen(true)}
        >
          Companion settings
        </Button>
      </Card>

      <Card radius="lg" padding="lg" className="card-stack card-stack--tight">
        <SectionHeader
          id="profile-settings-title"
          eyebrow="Settings"
          title="Preferences"
          description="Most preferences arrive in Phase 1. Tap any row to see exactly what it will do."
        />
        <ul className="settings-list" aria-labelledby="profile-settings-title">
          {SETTINGS_ROWS.map((row) => {
            const Icon = row.icon
            return (
              <li key={row.id}>
                <button type="button" className="settings-row" onClick={() => openNotice(row.notice)}>
                  <span className="settings-row__icon" aria-hidden="true">
                    <Icon size={18} strokeWidth={2} />
                  </span>
                  <span className="settings-row__text">
                    <span className="settings-row__title">{row.label}</span>
                    <span className="settings-row__desc">{row.hint}</span>
                  </span>
                  <Badge tone="neutral" size="sm">
                    Soon
                  </Badge>
                  <ChevronRight size={16} aria-hidden="true" className="settings-row__chevron" />
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      <p className="phase-note">
        <Info size={16} aria-hidden="true" />
        <span>
          You’re looking at Phase 0 — ToDoom’s design foundation. Everything except your theme choice is sample data
          held in this tab; there’s no account, no server, and nothing leaves your browser.
        </span>
      </p>

      <CompanionSettingsDialog
        open={companionOpen}
        onClose={() => setCompanionOpen(false)}
        mood={mood}
        onMoodChange={setMood}
      />

      {notice && (
        <FeatureNotice
          open={noticeOpen}
          onClose={() => setNoticeOpen(false)}
          title={notice.title}
          description={notice.description}
          details={notice.details}
          badge={notice.badge}
        />
      )}
    </div>
  )
}
