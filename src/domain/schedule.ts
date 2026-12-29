import {
  addDays,
  fmtRange,
  fmtDayFull,
  isPast,
  maxDate,
  minDate,
  nextWeekdayOnOrAfter,
  timesOverlap,
  toMin,
  fromMin,
  weekdayOf,
  WEEKDAYS,
} from './time'
import { RuleError, type DB, type FixedSlot, type Now, type Proposal, type Role, type WeeklyTime } from './types'

export const WORK_START = '07:00'
export const WORK_END = '22:00'
/** Số ngày sinh sẵn buổi học từ lịch cố định. */
export const HORIZON_DAYS = 84

let seq = 0
/** Không dùng crypto.randomUUID vì không có khi mở qua http trong mạng LAN. */
export const newId = () => `${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 8)}`

/** Khung giờ cần kiểm tra: một ngày cụ thể hoặc lặp hằng tuần. */
export type Candidate =
  | { type: 'once'; date: string; start: string; end: string }
  | ({ type: 'weekly'; from: string; to?: string } & WeeklyTime)

export interface Ignore {
  slotIds?: string[]
  requestId?: string
  lessonId?: string
}

type Occupied = Candidate & { studentId: string; held: boolean; slotId?: string; skip?: Set<string> }

export const slotRunsOn = (s: FixedSlot, date: string) =>
  s.weekday === weekdayOf(date) && s.from <= date && (!s.to || date <= s.to) && !s.skipDates?.includes(date)

export const slotIsLive = (s: FixedSlot, today: string) => !s.to || (s.to >= today && s.to >= s.from)

export function proposalCandidates(p: Proposal, minFrom?: string): Candidate[] {
  if (p.type === 'once') return [p]
  const from = minFrom ? maxDate(p.from, minFrom) : p.from
  return p.slots.map((s) => ({ type: 'weekly', from, ...s }))
}

/** Tất cả khung giờ đang chiếm chỗ: buổi học (trừ buổi nghỉ), lịch cố định, yêu cầu đang chờ. */
function occupied(db: DB, ignore: Ignore): Occupied[] {
  const out: Occupied[] = []
  const made = new Map<string, Set<string>>()
  for (const l of db.lessons) {
    if (l.slotId) {
      if (!made.has(l.slotId)) made.set(l.slotId, new Set())
      made.get(l.slotId)!.add(l.date)
    }
    if (l.status === 'off' || l.id === ignore.lessonId) continue
    if (l.slotId && ignore.slotIds?.includes(l.slotId)) continue
    out.push({ type: 'once', date: l.date, start: l.start, end: l.end, studentId: l.studentId, held: false })
  }
  for (const s of db.slots) {
    if (ignore.slotIds?.includes(s.id)) continue
    // Ngày đã có buổi cụ thể thì buổi đó quyết định (có thể là buổi nghỉ, tức là trống).
    const skip = new Set([...(made.get(s.id) ?? []), ...(s.skipDates ?? [])])
    out.push({
      type: 'weekly', weekday: s.weekday, start: s.start, end: s.end, from: s.from, to: s.to,
      studentId: s.studentId, held: false, slotId: s.id, skip,
    })
  }
  for (const r of db.requests) {
    if (r.status !== 'pending' || r.id === ignore.requestId) continue
    for (const c of proposalCandidates(r.proposal)) out.push({ ...c, studentId: r.studentId, held: true })
  }
  return out
}

function onceHitsWeekly(date: string, w: Extract<Candidate, { type: 'weekly' }>, skip?: Set<string>) {
  return w.weekday === weekdayOf(date) && w.from <= date && (!w.to || date <= w.to) && !skip?.has(date)
}

function clash(a: Candidate, b: Occupied): boolean {
  if (!timesOverlap(a, b)) return false
  if (a.type === 'once') return b.type === 'once' ? a.date === b.date : onceHitsWeekly(a.date, b, b.skip)
  if (b.type === 'once') return onceHitsWeekly(b.date, a)
  if (a.weekday !== b.weekday) return false
  // Có ít nhất một ngày chung trong hai khoảng áp dụng.
  const first = nextWeekdayOnOrAfter(maxDate(a.from, b.from), a.weekday)
  return (!a.to || first <= a.to) && (!b.to || first <= b.to)
}

/** Ca đã có lịch được ưu tiên trả về trước ca đang giữ chỗ. */
export function findConflict(db: DB, cand: Candidate, ignore: Ignore = {}): Occupied | undefined {
  const hits = occupied(db, ignore).filter((o) => clash(cand, o))
  return hits.find((h) => !h.held) ?? hits[0]
}

export type Avail = 'free' | 'busy' | 'held' | 'past'

/** Dùng cho cả hai vai trò: chỉ trả về trạng thái, không kèm thông tin học sinh khác. */
export function availability(db: DB, cand: Candidate, now: Now, ignore: Ignore = {}): Avail {
  if (cand.type === 'once' && isPast(cand.date, cand.start, now)) return 'past'
  const hit = findConflict(db, cand, ignore)
  return hit ? (hit.held ? 'held' : 'busy') : 'free'
}

export function assertTime(t: { start: string; end: string }) {
  if (t.start >= t.end) throw new RuleError('Giờ kết thúc phải sau giờ bắt đầu.')
  if (toMin(t.end) - toMin(t.start) < 30) throw new RuleError('Mỗi ca cần ít nhất 30 phút.')
  if (t.start < WORK_START || t.end > WORK_END)
    throw new RuleError(`Giờ học phải trong khoảng ${WORK_START} - ${WORK_END}.`)
}

/** Báo lỗi nếu chồng giờ. Phụ huynh không được thấy tên học sinh khác. */
export function assertFree(db: DB, cands: Candidate[], role: Role, ignore: Ignore = {}) {
  cands.forEach((c, i) => {
    assertTime(c)
    if (cands.slice(0, i).some((x) => clash(c, { ...x, studentId: '', held: false })))
      throw new RuleError('Các khung giờ vừa chọn bị chồng nhau.')
    const hit = findConflict(db, c, ignore)
    if (!hit) return
    const when = c.type === 'once' ? fmtDayFull(c.date) : WEEKDAYS[c.weekday]
    if (role === 'parent')
      throw new RuleError(
        `${when}, ${fmtRange(c)}: giáo viên ${hit.held ? 'đang giữ chỗ chờ xác nhận' : 'đã có lịch'}. Vui lòng chọn giờ khác.`,
      )
    const name = db.students.find((s) => s.id === hit.studentId)?.name ?? 'học sinh khác'
    throw new RuleError(
      `Trùng giờ: ${when}, ${fmtRange(hit)} ${hit.held ? 'đang giữ chỗ cho yêu cầu của' : 'đã có lịch dạy'} ${name}.`,
    )
  })
}

/** Sinh các buổi còn thiếu từ lịch cố định. Không bao giờ sửa hay xóa buổi đã có. */
export function ensureLessons(db: DB, today: string): boolean {
  const have = new Set(db.lessons.filter((l) => l.slotId).map((l) => `${l.slotId}|${l.date}`))
  const limit = addDays(today, HORIZON_DAYS)
  let added = false
  for (const s of db.slots) {
    const end = s.to ? minDate(s.to, limit) : limit
    for (let d = nextWeekdayOnOrAfter(s.from, s.weekday); d <= end; d = addDays(d, 7)) {
      if (have.has(`${s.id}|${d}`) || s.skipDates?.includes(d)) continue
      db.lessons.push({
        id: newId(), studentId: s.studentId, date: d, start: s.start, end: s.end,
        kind: 'fixed', status: 'pending', slotId: s.id,
      })
      added = true
    }
  }
  return added
}

/** Kết thúc một lịch cố định kể từ `from`: chỉ bỏ các buổi "Chưa dạy" trong tương lai. */
export function endSlot(db: DB, slot: FixedSlot, from: string, now: Now): { offDates: string[] } {
  const future = db.lessons.filter((l) => l.slotId === slot.id && l.date >= from && !isPast(l.date, l.start, now))
  const drop = new Set(future.filter((l) => l.status === 'pending').map((l) => l.id))
  db.lessons = db.lessons.filter((l) => !drop.has(l.id))
  const lastDay = addDays(from, -1)
  slot.to = slot.to ? minDate(slot.to, lastDay) : lastDay
  return { offDates: future.filter((l) => l.status === 'off').map((l) => l.date) }
}

/** Thay lịch cũ bằng lịch mới từ ngày `from`. Đã kiểm tra trùng giờ trước khi gọi. */
export function replaceSlots(db: DB, pairs: { oldId: string; time: WeeklyTime; to?: string }[], from: string, now: Now) {
  for (const { oldId, time, to } of pairs) {
    const old = db.slots.find((s) => s.id === oldId)
    if (!old) throw new RuleError('Lịch cố định cũ không còn tồn tại.')
    const { offDates } = endSlot(db, old, from, now)
    db.slots.push({
      id: newId(), studentId: old.studentId, weekday: time.weekday, start: time.start, end: time.end,
      from, to, skipDates: offDates.length ? offDates : undefined,
    })
  }
  ensureLessons(db, now.date)
}

export interface DayItem {
  key: string
  type: 'lesson' | 'planned' | 'held'
  studentId: string
  start: string
  end: string
  lessonId?: string
  requestId?: string
}

/** Mọi thứ xảy ra trong một ngày, dùng cho lịch dạy của giáo viên. */
export function dayItems(db: DB, date: string): DayItem[] {
  const out: DayItem[] = []
  const lessons = db.lessons.filter((l) => l.date === date)
  for (const l of lessons)
    out.push({ key: l.id, type: 'lesson', studentId: l.studentId, start: l.start, end: l.end, lessonId: l.id })
  // Ngày xa hơn phần đã sinh sẵn vẫn hiện theo lịch cố định.
  for (const s of db.slots)
    if (slotRunsOn(s, date) && !lessons.some((l) => l.slotId === s.id))
      out.push({ key: s.id + date, type: 'planned', studentId: s.studentId, start: s.start, end: s.end })
  for (const r of db.requests) {
    if (r.status !== 'pending') continue
    proposalCandidates(r.proposal).forEach((c, i) => {
      if (c.type === 'once' ? c.date === date : onceHitsWeekly(date, c))
        out.push({ key: `${r.id}-${i}`, type: 'held', studentId: r.studentId, start: c.start, end: c.end, requestId: r.id })
    })
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : 1))
}

/** Các khoảng trống (từ 30 phút) trong giờ làm việc của một ngày. */
export function freeRanges(db: DB, date: string): { start: string; end: string }[] {
  const busy = dayItems(db, date).filter(
    (i) => i.type !== 'lesson' || db.lessons.find((l) => l.id === i.lessonId)?.status !== 'off',
  )
  const out: { start: string; end: string }[] = []
  let cur = toMin(WORK_START)
  const push = (to: number) => to - cur >= 30 && out.push({ start: fromMin(cur), end: fromMin(to) })
  for (const b of busy) {
    push(toMin(b.start))
    cur = Math.max(cur, toMin(b.end))
  }
  push(toMin(WORK_END))
  return out
}
