export interface ReminderSchedule {
  enabled: boolean
  time: string // HH:mm
  quietStart: string
  quietEnd: string
}

const STORAGE_KEY = 'sutradhar.reminder.lastFiredDate'

export function canNotify(): boolean {
  return typeof window !== 'undefined' && 'Notification' in window
}

export function notificationPermission(): NotificationPermission | 'unsupported' {
  if (!canNotify()) return 'unsupported'
  return Notification.permission
}

export async function requestNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (!canNotify()) return 'unsupported'
  if (Notification.permission === 'granted') return 'granted'
  if (Notification.permission === 'denied') return 'denied'
  try {
    return await Notification.requestPermission()
  } catch {
    return Notification.permission
  }
}

export function showLocalNotification(title: string, options?: NotificationOptions): boolean {
  if (!canNotify()) return false
  if (Notification.permission !== 'granted') return false
  try {
    // Prefer service worker notification when available (works better on mobile/PWA)
    navigator.serviceWorker?.ready
      .then((reg) => {
        reg.showNotification(title, {
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          tag: 'sutradhar-reminder',
          // @ts-expect-error - renotify is supported in SW notifications
          renotify: true,
          ...options,
        })
      })
      .catch(() => {
        new Notification(title, options)
      })
    return true
  } catch {
    return false
  }
}

function parseHHmm(s: string): { h: number; m: number } {
  const [h, m] = s.split(':').map(Number)
  return { h: Number.isFinite(h) ? h : 8, m: Number.isFinite(m) ? m : 0 }
}

function isQuiet(now: Date, quietStart: string, quietEnd: string): boolean {
  const { h: sh, m: sm } = parseHHmm(quietStart)
  const { h: eh, m: em } = parseHHmm(quietEnd)
  const start = sh * 60 + sm
  const end = eh * 60 + em
  const cur = now.getHours() * 60 + now.getMinutes()
  if (start === end) return false
  if (start < end) return cur >= start && cur < end
  return cur >= start || cur < end
}

export function shouldFireReminder(now: Date, schedule: ReminderSchedule): boolean {
  if (!schedule.enabled) return false
  if (notificationPermission() !== 'granted') return false
  if (isQuiet(now, schedule.quietStart, schedule.quietEnd)) return false
  const { h, m } = parseHHmm(schedule.time)
  if (now.getHours() !== h || now.getMinutes() !== m) return false
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  const last = localStorage.getItem(STORAGE_KEY)
  return last !== today
}

export function markReminderFired(now: Date): void {
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`
  localStorage.setItem(STORAGE_KEY, today)
}

export function getReminderDebugInfo(): string {
  const perm = notificationPermission()
  const last = localStorage.getItem(STORAGE_KEY)
  return `Permission: ${perm}${last ? ` · Last fired: ${last}` : ''}`
}
