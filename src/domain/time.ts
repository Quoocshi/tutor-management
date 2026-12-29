import type { Now, WeeklyTime } from './types'

const pad = (n: number) => String(n).padStart(2, '0')

/** Giờ Việt Nam (UTC+7, không có giờ mùa hè), không phụ thuộc múi giờ của máy. */
export function vnNow(d: Date = new Date()): Now {
  const s = new Date(d.getTime() + 7 * 3600_000).toISOString()
  return { date: s.slice(0, 10), time: s.slice(11, 16), iso: d.toISOString() }
}

const utc = (date: string) => new Date(`${date}T00:00:00Z`)

export function addDays(date: string, n: number): string {
  const d = utc(date)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}

/** 1 = Thứ 2 … 7 = Chủ nhật */
export const weekdayOf = (date: string) => utc(date).getUTCDay() || 7
export const mondayOf = (date: string) => addDays(date, 1 - weekdayOf(date))
export const nextWeekdayOnOrAfter = (date: string, weekday: number) =>
  addDays(date, (weekday - weekdayOf(date) + 7) % 7)

export const monthOf = (date: string) => date.slice(0, 7)
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number)
  const i = y * 12 + (m - 1) + n
  return `${Math.floor(i / 12)}-${pad((i % 12) + 1)}`
}
export const lastDayOf = (month: string) => addDays(`${addMonths(month, 1)}-01`, -1)

export const maxDate = (a: string, b: string) => (a > b ? a : b)
export const minDate = (a: string, b: string) => (a < b ? a : b)

export const toMin = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5))
export const fromMin = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

interface Range {
  start: string
  end: string
}
/** Hai ca sát giờ nhau (18:00-19:30 và 19:30-21:00) không tính là chồng. */
export const timesOverlap = (a: Range, b: Range) => a.start < b.end && b.start < a.end

export const isPast = (date: string, start: string, now: Now) =>
  date < now.date || (date === now.date && start <= now.time)

export const WEEKDAYS = ['', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7', 'Chủ nhật']
export const WEEKDAYS_SHORT = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']

export const fmtDate = (date: string) => date.split('-').reverse().join('/')
export const fmtDayMonth = (date: string) => fmtDate(date).slice(0, 5)
export const fmtDayFull = (date: string) => `${WEEKDAYS[weekdayOf(date)]}, ${fmtDate(date)}`
export const fmtMonth = (month: string) => month.split('-').reverse().join('/')
export const fmtRange = (r: Range) => `${r.start} - ${r.end}`
export const fmtWeekly = (w: WeeklyTime) => `${WEEKDAYS[w.weekday]}, ${fmtRange(w)}`
export function fmtDateTime(iso: string): string {
  const n = vnNow(new Date(iso))
  return `${n.time} ${fmtDate(n.date)}`
}

/** Tự chèn dấu / khi gõ: '05062014' và '5/6/2014' đều thành '05/06/2014'. */
export function maskDate(v: string): string {
  const s = v
    .replace(/[^\d/]/g, '')
    .replace(/^(\d)\//, (_, d) => `0${d}/`)
    .replace(/^(\d\d)\/(\d)\//, (_, d, m) => `${d}/0${m}/`)
  const n = s.replace(/\D/g, '').slice(0, 8)
  const parts = [n.slice(0, 2), n.slice(2, 4), n.slice(4)].filter(Boolean)
  return parts.join('/') + (s.endsWith('/') && (n.length === 2 || n.length === 4) ? '/' : '')
}

/** 'dd/mm/yyyy' → 'YYYY-MM-DD', trả về null nếu ngày không tồn tại. */
export function parseDmy(s: string): string | null {
  const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(s.trim())
  if (!m) return null
  const iso = `${m[3]}-${pad(+m[2])}-${pad(+m[1])}`
  const d = utc(iso)
  return !isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso ? iso : null
}

export const fmtMoney = (n: number) =>
  `${String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}\u00a0₫`
