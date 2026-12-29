import { assertOwn, getStudent, notify, tomorrow } from './actions'
import { assertFree, ensureLessons, newId, proposalCandidates, replaceSlots, slotIsLive } from './schedule'
import { fmtDate, fmtDayFull, fmtRange, fmtWeekly, isPast, maxDate } from './time'
import {
  RuleError, type Ctx, type DB, type Now, type Proposal, type RequestEvent, type Role, type ScheduleRequest,
} from './types'

const other = (r: Role): Role => (r === 'teacher' ? 'parent' : 'teacher')

export const describeProposal = (p: Proposal) =>
  p.type === 'once'
    ? `${fmtDayFull(p.date)}, ${fmtRange(p)}`
    : `${p.slots.map(fmtWeekly).join('; ')} (từ ${fmtDate(p.from)})`

const kindName = (r: ScheduleRequest) => (r.kind === 'makeup' ? 'học bù' : 'đổi lịch cố định')

function tell(db: DB, now: Now, r: ScheduleRequest, to: Role, title: string, body: string) {
  const type = r.kind === 'makeup' ? 'makeup' : 'schedule'
  if (to === 'parent') notify(db, now, r.studentId, type, title, body, `/ph/yeu-cau/${r.id}`)
  else notify(db, now, 'teacher', type, title, `${getStudent(db, r.studentId).name}: ${body}`, `/gv/yeu-cau/${r.id}`)
}

function find(db: DB, ctx: Ctx, id: string): ScheduleRequest {
  const r = db.requests.find((x) => x.id === id)
  if (!r || (ctx.actor.role === 'parent' && ctx.actor.studentId !== r.studentId))
    throw new RuleError('Không tìm thấy yêu cầu.')
  return r
}

function log(r: ScheduleRequest, ctx: Ctx, action: RequestEvent['action'], proposal?: Proposal, note?: string) {
  r.history.push({ at: ctx.now.iso, by: ctx.actor.role, action, proposal, note: note?.trim() || undefined })
  r.updatedAt = ctx.now.iso
}

const assertOldSlots = (db: DB, r: Pick<ScheduleRequest, 'oldSlots'>, now: Now) => {
  for (const o of r.oldSlots) {
    const s = db.slots.find((x) => x.id === o.id)
    if (!s || !slotIsLive(s, now.date)) throw new RuleError('Lịch cố định cũ đã thay đổi. Vui lòng tạo yêu cầu mới.')
  }
}

function assertProposal(db: DB, ctx: Ctx, r: Pick<ScheduleRequest, 'kind' | 'oldSlots'>, p: Proposal, requestId?: string) {
  if (p.type === 'once') {
    if (r.kind !== 'makeup') throw new RuleError('Đề xuất không đúng loại yêu cầu.')
    if (isPast(p.date, p.start, ctx.now)) throw new RuleError('Khung giờ này đã qua. Vui lòng chọn giờ khác.')
  } else {
    if (r.kind !== 'change') throw new RuleError('Đề xuất không đúng loại yêu cầu.')
    if (p.slots.length !== r.oldSlots.length) throw new RuleError(`Vui lòng chọn đủ ${r.oldSlots.length} ca mới.`)
    if (p.from <= ctx.now.date) throw new RuleError('Lịch mới phải áp dụng từ ngày mai trở đi.')
    const same = (i: number) =>
      p.slots[i].weekday === r.oldSlots[i].weekday && p.slots[i].start === r.oldSlots[i].start && p.slots[i].end === r.oldSlots[i].end
    if (p.slots.some((_, i) => same(i))) throw new RuleError('Có ca mới trùng với lịch cũ. Vui lòng chọn giờ khác.')
    for (const o of r.oldSlots) {
      const s = db.slots.find((x) => x.id === o.id)
      if (s?.to && s.to < p.from) throw new RuleError('Lịch cũ kết thúc trước ngày áp dụng lịch mới.')
    }
  }
  assertFree(db, proposalCandidates(p), ctx.actor.role, { requestId, slotIds: r.oldSlots.map((o) => o.id) })
}

const assertNoDuplicate = (db: DB, r: Pick<ScheduleRequest, 'kind' | 'studentId' | 'missedLessonId'>, selfId?: string) => {
  const pending = db.requests.filter((x) => x.status === 'pending' && x.id !== selfId && x.studentId === r.studentId)
  if (r.kind === 'change' && pending.some((x) => x.kind === 'change'))
    throw new RuleError('Đang có một yêu cầu đổi lịch chờ xử lý.')
  if (r.missedLessonId && pending.some((x) => x.missedLessonId === r.missedLessonId))
    throw new RuleError('Buổi nghỉ này đã có yêu cầu học bù đang chờ.')
  if (r.missedLessonId && db.lessons.some((l) => l.missedLessonId === r.missedLessonId && l.status !== 'off'))
    throw new RuleError('Buổi nghỉ này đã được xếp lịch học bù.')
}

export function requestMakeup(
  db: DB, ctx: Ctx, studentId: string, p: Extract<Proposal, { type: 'once' }>, missedLessonId?: string, note = '',
): string {
  assertOwn(ctx, studentId)
  if (!getStudent(db, studentId).active) throw new RuleError('Học sinh đang ngừng học.')
  if (missedLessonId && !db.lessons.some((l) => l.id === missedLessonId && l.studentId === studentId && l.status === 'off'))
    throw new RuleError('Buổi nghỉ cần học bù không hợp lệ.')
  return create(db, ctx, { studentId, kind: 'makeup', oldSlots: [], missedLessonId }, p, note)
}

/** Phụ huynh xin đổi lịch cố định. Giáo viên sửa trực tiếp ở trang học sinh. */
export function requestChange(
  db: DB, ctx: Ctx, studentId: string, slotIds: string[], p: Extract<Proposal, { type: 'weekly' }>, note = '',
): string {
  assertOwn(ctx, studentId)
  if (!slotIds.length) throw new RuleError('Vui lòng chọn buổi muốn đổi.')
  const oldSlots = slotIds.map((id) => {
    const s = db.slots.find((x) => x.id === id && x.studentId === studentId)
    if (!s) throw new RuleError('Không tìm thấy lịch cố định.')
    return { id, weekday: s.weekday, start: s.start, end: s.end }
  })
  assertOldSlots(db, { oldSlots }, ctx.now)
  return create(db, ctx, { studentId, kind: 'change', oldSlots }, p, note)
}

function create(
  db: DB, ctx: Ctx, base: Pick<ScheduleRequest, 'studentId' | 'kind' | 'oldSlots' | 'missedLessonId'>, p: Proposal, note: string,
): string {
  assertNoDuplicate(db, base)
  assertProposal(db, ctx, base, p)
  const r: ScheduleRequest = {
    id: newId(), ...base, status: 'pending', turn: other(ctx.actor.role), proposal: p,
    createdAt: ctx.now.iso, updatedAt: ctx.now.iso, history: [],
  }
  log(r, ctx, 'propose', p, note)
  db.requests.unshift(r)
  tell(db, ctx.now, r, r.turn, r.kind === 'makeup' ? 'Đề xuất lịch học bù' : 'Yêu cầu đổi lịch cố định', describeProposal(p))
  return r.id
}

/** Bên vừa bị từ chối được đề xuất lại; bên đang đến lượt được đề xuất giờ khác. */
export function canCounter(r: ScheduleRequest, role: Role): boolean {
  if (r.status === 'pending') return r.turn === role
  return r.status === 'rejected' && r.history[r.history.length - 1]?.by !== role
}

export function counterRequest(db: DB, ctx: Ctx, id: string, p: Proposal, note = '') {
  const r = find(db, ctx, id)
  if (!canCounter(r, ctx.actor.role)) throw new RuleError('Chưa đến lượt bạn phản hồi yêu cầu này.')
  if (!getStudent(db, r.studentId).active) throw new RuleError('Học sinh đang ngừng học.')
  assertNoDuplicate(db, r, r.id)
  assertOldSlots(db, r, ctx.now)
  assertProposal(db, ctx, r, p, r.id)
  r.proposal = p
  r.status = 'pending'
  r.turn = other(ctx.actor.role)
  log(r, ctx, 'counter', p, note)
  tell(db, ctx.now, r, r.turn, `Đề xuất giờ khác cho yêu cầu ${kindName(r)}`, describeProposal(p))
}

const assertTurn = (r: ScheduleRequest, ctx: Ctx) => {
  if (r.status !== 'pending') throw new RuleError('Yêu cầu này đã được xử lý.')
  if (r.turn !== ctx.actor.role) throw new RuleError('Đang chờ bên kia phản hồi.')
}

export function acceptRequest(db: DB, ctx: Ctx, id: string) {
  const r = find(db, ctx, id)
  assertTurn(r, ctx)
  const p = r.proposal
  const ignore = { requestId: r.id, slotIds: r.oldSlots.map((o) => o.id) }
  if (p.type === 'once') {
    if (isPast(p.date, p.start, ctx.now)) throw new RuleError('Khung giờ này đã qua. Vui lòng đề xuất giờ khác.')
    assertFree(db, [p], ctx.actor.role, ignore)
    const missed = db.lessons.find((l) => l.id === r.missedLessonId)
    db.lessons.push({
      id: newId(), studentId: r.studentId, date: p.date, start: p.start, end: p.end, kind: 'makeup', status: 'pending',
      missedLessonId: r.missedLessonId, note: missed ? `Học bù cho buổi ${fmtDate(missed.date)}` : undefined,
    })
  } else {
    assertOldSlots(db, r, ctx.now)
    const from = maxDate(p.from, tomorrow(ctx.now))
    assertFree(db, proposalCandidates(p, from), ctx.actor.role, ignore)
    replaceSlots(
      db,
      r.oldSlots.map((o, i) => ({ oldId: o.id, time: p.slots[i], to: db.slots.find((s) => s.id === o.id)?.to })),
      from, ctx.now,
    )
  }
  r.status = 'accepted'
  log(r, ctx, 'accept')
  tell(db, ctx.now, r, other(ctx.actor.role), `Đã đồng ý ${kindName(r)}`, describeProposal(p))
  ensureLessons(db, ctx.now.date)
}

export function rejectRequest(db: DB, ctx: Ctx, id: string, reason: string) {
  const r = find(db, ctx, id)
  assertTurn(r, ctx)
  if (!reason.trim()) throw new RuleError('Vui lòng nhập lý do từ chối.')
  r.status = 'rejected'
  log(r, ctx, 'reject', undefined, reason)
  tell(db, ctx.now, r, other(ctx.actor.role), `Yêu cầu ${kindName(r)} bị từ chối`, `Lý do: ${reason.trim()}`)
}

/** Bên đang chờ trả lời rút lại đề xuất của mình. */
export function cancelRequest(db: DB, ctx: Ctx, id: string) {
  const r = find(db, ctx, id)
  if (r.status !== 'pending') throw new RuleError('Yêu cầu này đã được xử lý.')
  if (r.turn === ctx.actor.role) throw new RuleError('Đến lượt bạn phản hồi: hãy đồng ý, từ chối hoặc đề xuất giờ khác.')
  r.status = 'cancelled'
  log(r, ctx, 'cancel')
  tell(db, ctx.now, r, other(ctx.actor.role), `Đã hủy yêu cầu ${kindName(r)}`, describeProposal(r.proposal))
}

