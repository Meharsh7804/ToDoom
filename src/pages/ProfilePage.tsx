import { useState } from 'react'
import {
  Accessibility,
  Bell,
  ChevronRight,
  Download,
  Info,
  LifeBuoy,
  ShieldCheck,
  Sparkles,
  Upload,
  type LucideIcon,
} from 'lucide-react'
import { useRef } from 'react'
import { Avatar } from '../components/ui/Avatar'
import { Badge } from '../components/ui/Badge'
import { Button, ButtonLink } from '../components/ui/Button'
import { Card } from '../components/ui/Card'
import { FeatureNotice } from '../components/ui/FeatureNotice'
import { SectionHeader } from '../components/ui/SectionHeader'
import { ThemeSelector } from '../components/theme/ThemeSelector'
import { Companion } from '../components/companion/Companion'
import { usePreviewData } from '../state/preview-data'
import { loadLocalData, replaceLocalData, validateSnapshot } from '../persistence/database'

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
  status: string
  notice: NoticeContent
}

const SETTINGS_ROWS: readonly SettingsRow[] = [
  {
    id: 'notifications',
    label: 'Notifications & reminders',
    hint: 'Gentle nudges at the right moment',
    icon: Bell,
    status: 'Saved preference',
    notice: {
      title: 'Notifications & reminders',
      description:
        'Reminder times can be saved per habit, but browser notifications are not sent in this local-only release.',
      details: [
        'Reminder times are kept as preferences on this device',
        'Browser notifications are not currently scheduled',
        'You can disable a reminder from the habit editor',
      ],
    },
  },
  {
    id: 'privacy',
    label: 'Privacy & data',
    hint: 'Your words stay yours',
    icon: ShieldCheck,
    status: 'Ready',
    notice: {
      title: 'Privacy & data',
      description:
        'Your profile, habits, tasks and history are stored in this browser using IndexedDB. Nothing is sent to a server.',
      details: [
        'No trackers, no ads and no third-party analytics',
        'Export a JSON backup or replace local data with a validated backup',
        'Clearing this browser’s site data removes your local information',
      ],
    },
  },
  {
    id: 'accessibility',
    label: 'Accessibility & display',
    hint: 'Text size, motion and contrast',
    icon: Accessibility,
    status: 'Partial',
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
    status: 'Info',
    notice: {
      title: 'Help & support',
      description:
        'A dedicated help centre is not included in this local release.',
      details: [
        'Replay optional guides for habits, growth and reviews in Companion Studio',
        'Answers to common questions about streaks and milestones',
        'A direct way to send feedback or report a problem',
      ],
    },
  },
  {
    id: 'about',
    label: 'About ToDoom',
    hint: 'About this local app',
    icon: Info,
    status: 'Ready',
    notice: {
      badge: 'Version 0.2.0',
      title: 'About ToDoom',
      description:
        'ToDoom is a warm, personal growth companion — build habits, keep small promises, and become someone you’re proud of.',
      details: [
        'Habit schedules, one-time tasks and progress are managed locally',
        'React, Vite and TypeScript — zero paid services, no backend',
        'Fonts and companion character artwork are stored locally in the app',
        'IndexedDB stores personal records on this device; theme preference stays in localStorage',
      ],
    },
  },
]

export function ProfilePage() {
  const [notice, setNotice] = useState<NoticeContent | null>(null)
  const [noticeOpen, setNoticeOpen] = useState(false)
  const { profile, companionProfile, setError, refresh } = usePreviewData()
  const importInput = useRef<HTMLInputElement>(null)
  const downloadBackup = async () => {
    try {
      const snapshot = await loadLocalData()
      const blob = new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement('a')
      anchor.href = url
      anchor.download = `todoom-backup-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not export your data.')
    }
  }
  const importBackup = async (file?: File) => {
    if (!file) return
    try {
      const parsed: unknown = JSON.parse(await file.text())
      if (!validateSnapshot(parsed)) throw new Error('This file is not a valid ToDoom backup.')
      if (!window.confirm('Replace all ToDoom data on this device with this backup? This cannot be undone.')) return
      await replaceLocalData(parsed)
      await refresh()
      setError(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Could not import this backup.')
    } finally {
      if (importInput.current) importInput.current.value = ''
    }
  }

  const openNotice = (content: NoticeContent) => {
    setNotice(content)
    setNoticeOpen(true)
  }

  return (
    <div className="page profile-page">
      <Card radius="lg" padding="lg" className="profile-hero">
        <div className="profile-hero__id">
          <Avatar name={profile?.displayName || 'ToDoom'} initials={profile?.avatarInitials} size="xl" />
          <div className="profile-hero__text">
            <p className="eyebrow">
              Your local profile
            </p>
            <h1 className="page-title">{profile?.displayName || 'Welcome to ToDoom'}</h1>
            <p className="profile-hero__tagline">Become someone you’re proud of — one small, steady step at a time.</p>
          </div>
        </div>
        <div className="profile-hero__side">
          <div className="profile-hero__badges">
            <Badge tone="primary" icon={<Sparkles size={12} />}>Personal growth</Badge>
            <Badge tone="neutral">{profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone}</Badge>
          </div>
          <ButtonLink
            variant="secondary"
            size="sm"
            to="/onboarding?edit=1"
          >
            Edit preferences
          </ButtonLink>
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
          <Companion
            mood="happy"
            size="md"
            characterId={companionProfile.characterId}
            appearance={companionProfile.appearance}
            animated={companionProfile.interactionSettings.animationsEnabled}
          />
        </div>
        <div className="companion-entry__text">
          <p className="eyebrow">Your companion</p>
          <h2 id="profile-companion-title" className="section-title">
            {companionProfile.name} keeps you company
          </h2>
          <p className="companion-entry__desc">
            Choose a character, shape its personality, manage local memories and set your boundaries in Companion Studio.
          </p>
        </div>
        <ButtonLink
          variant="soft"
          size="md"
          iconLeft={<Sparkles size={15} />}
          to="/companion"
        >
          Open Companion Studio
        </ButtonLink>
      </Card>

      <Card radius="lg" padding="lg" className="card-stack card-stack--tight">
        <SectionHeader
          id="profile-settings-title"
          eyebrow="Settings"
          title="Preferences"
          description="Your theme, companion and private local data are managed here."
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
                  <Badge tone={row.status === 'Ready' ? 'success' : 'neutral'} size="sm">
                    {row.status}
                  </Badge>
                  <ChevronRight size={16} aria-hidden="true" className="settings-row__chevron" />
                </button>
              </li>
            )
          })}
        </ul>
      </Card>

      <Card radius="lg" padding="lg" className="card-stack card-stack--tight">
        <SectionHeader
          id="profile-data-title"
          eyebrow="Your data"
          title="Local backup"
          description="Download a portable copy or restore a previously exported ToDoom backup. Import replaces the data currently on this device."
        />
        <div className="profile-data-actions">
          <Button variant="secondary" iconLeft={<Download size={16} />} onClick={() => void downloadBackup()}>Export JSON backup</Button>
          <Button variant="secondary" iconLeft={<Upload size={16} />} onClick={() => importInput.current?.click()}>Import backup</Button>
          <input ref={importInput} className="sr-only" type="file" accept="application/json,.json" aria-label="Choose ToDoom JSON backup" onChange={(event) => void importBackup(event.target.files?.[0])} />
        </div>
      </Card>

      <p className="phase-note">
        <Info size={16} aria-hidden="true" />
        <span>
          Your profile, habits, tasks and activity are stored on this device. There is no account, cloud service or network-based assistant.
        </span>
      </p>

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
