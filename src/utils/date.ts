import { clsx, type ClassValue } from 'clsx'
import { twMerge } from 'tailwind-merge'

let configuredDayStartHour = 0

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function setDayStartHour(hour: number): void {
  configuredDayStartHour = Number.isInteger(hour) && hour >= 0 && hour <= 23 ? hour : 0
}

export function uid(prefix = ''): string {
  const id =
    typeof crypto !== 'undefined' && 'randomUUID' in crypto
      ? crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36)
  return prefix ? `${prefix}_${id}` : id
}

export function todayKey(d?: Date): string {
  const date = d ? new Date(d.getTime()) : new Date()
  if (!d && date.getHours() < configuredDayStartHour) date.setDate(date.getDate() - 1)
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

export function parseDateKey(key: string): Date {
  // Parse as local date to avoid timezone shifts
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function addDays(key: string, days: number): string {
  const d = parseDateKey(key)
  d.setDate(d.getDate() + days)
  return todayKey(d)
}

export function diffDays(a: string, b: string): number {
  // a - b in days
  const da = parseDateKey(a).getTime()
  const db = parseDateKey(b).getTime()
  return Math.round((da - db) / (1000 * 60 * 60 * 24))
}

export function startOfWeek(key: string, weekStartsOn: 0 | 1): string {
  const d = parseDateKey(key)
  const day = d.getDay() // 0 Sun
  const diff = weekStartsOn === 1 ? (day === 0 ? -6 : 1 - day) : -day
  d.setDate(d.getDate() + diff)
  return todayKey(d)
}

export function endOfWeek(key: string, weekStartsOn: 0 | 1): string {
  return addDays(startOfWeek(key, weekStartsOn), 6)
}

export function getWeekDates(key: string, weekStartsOn: 0 | 1): string[] {
  const start = startOfWeek(key, weekStartsOn)
  return Array.from({ length: 7 }, (_, i) => addDays(start, i))
}

export function formatDisplayDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  })
}

export function formatLongDate(key: string): string {
  const d = parseDateKey(key)
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

export function isSameMonth(a: string, b: string): boolean {
  return a.slice(0, 7) === b.slice(0, 7)
}

export function getMonthDays(year: number, monthIndex: number): string[] {
  // monthIndex 0-based
  const days: string[] = []
  const d = new Date(year, monthIndex, 1)
  while (d.getMonth() === monthIndex) {
    days.push(todayKey(d))
    d.setDate(d.getDate() + 1)
  }
  return days
}

export function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n))
}

export function formatMinutes(totalMinutes: number): string {
  const m = Math.max(0, Math.round(totalMinutes))
  const h = Math.floor(m / 60)
  const rem = m % 60
  if (h === 0) return `${rem}m`
  if (rem === 0) return `${h}h`
  return `${h}h ${rem}m`
}

export function isInQuietHours(
  now: Date,
  quietStart: string,
  quietEnd: string,
): boolean {
  const [sh, sm] = quietStart.split(':').map(Number)
  const [eh, em] = quietEnd.split(':').map(Number)
  const start = sh * 60 + sm
  const end = eh * 60 + em
  const cur = now.getHours() * 60 + now.getMinutes()
  if (start === end) return false
  if (start < end) return cur >= start && cur < end
  // wraps midnight
  return cur >= start || cur < end
}

export function dayOfWeek(key: string): number {
  return parseDateKey(key).getDay()
}

export function shortDayName(dayIndex: number): string {
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
  return names[dayIndex] ?? ''
}
