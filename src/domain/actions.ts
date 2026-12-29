import { findPayment, getPeriod, isLocked, listPeriods } from './fees'
import { assertFree, endSlot, ensureLessons, newId, replaceSlots } from './schedule'
import {
  addDays, addMonths, fmtDate, fmtDayFull, fmtMoney, fmtMonth, fmtRange, fmtWeekly, isPast, lastDayOf, monthOf,
} from './time'
import {
  RuleError, type Ctx, type DB, type Homework, type HomeworkType, type LessonStatus, type NextLesson, type Notice,
  type NoticeType, type Now, type Student, type WeeklyTime,
} from './types'

// ---------- Phân quyền và tiện ích ----------

export function assertTeacher(ctx: Ctx) {
  if (ctx.actor.role !== 'teacher') throw new RuleError('Chỉ giáo viên mới thực hiện được thao tác này.')
}

/** Phụ huynh chỉ thao tác trên hồ sơ của con mình. */
export function assertOwn(ctx: Ctx, studentId: string) {
  if (ctx.actor.role === 'parent' && ctx.actor.studentId !== studentId)
    throw new RuleError('Bạn không có quyền với hồ sơ này.')
}

export function getStudent(db: DB, id: string): Student {
  const s = db.students.find((x) => x.id === id)
  if (!s) throw new RuleError('Không tìm thấy học sinh.')
  return s
}

export function notify(
  db: DB, now: Now, to: string, type: NoticeType, title: string, body: string, link: string, key?: string,
) {
  if (key && db.notices.some((n) => n.key === key)) return
  const n: Notice = { id: newId(), to, type, title, body, link, at: now.iso, read: false }
  if (key) n.key = key
  db.notices.unshift(n)
}

const need = (v: string, label: string) => {
  const t = v.trim()
  if (!t) throw new RuleError(`Vui lòng nhập ${label}.`)
  return t
}

// ---------- Học sinh ----------

export type StudentInput = Pick<
  Student, 'name' | 'dob' | 'grade' | 'subject' | 'parentName' | 'parentPhone' | 'code'
>

function cleanStudent(i: StudentInput, now: Now): StudentInput {
  const out = {
    name: need(i.name, 'họ tên học sinh'),
    dob: need(i.dob, 'ngày sinh'),
    grade: need(i.grade, 'lớp'),
    subject: need(i.subject, 'môn học'),
    parentName: need(i.parentName, 'tên phụ huynh'),
    parentPhone: need(i.parentPhone, 'số điện thoại'),
    code: i.code.trim(),
  }
  if (out.dob >= now.date) throw new RuleError('Ngày sinh phải trước hôm nay.')
  if (!/^\d{6}$/.test(out.code)) throw new RuleError('Mã xác minh phải gồm đúng 6 chữ số.')
  return out
}

export const checkAmount = (n: number) => {
  if (!Number.isInteger(n) || n < 1000 || n > 100_000_000) throw new RuleError('Số tiền chưa hợp lệ.')
}

export function addStudent(db: DB, ctx: Ctx, input: StudentInput, price: number): string {
  assertTeacher(ctx)
  const data = cleanStudent(input, ctx.now)
  checkAmount(price)
  const id = newId()
  db.students.push({
    id, ...data, active: true, createdDate: ctx.now.date, semester: 'Học kỳ I', program: '', currentLesson: '',
    doneLessons: [],
  })
  db.rates.push({ id: newId(), studentId: id, amount: price, from: ctx.now.date })
  return id
}

export function updateStudent(db: DB, ctx: Ctx, id: string, input: StudentInput) {
  assertTeacher(ctx)
  Object.assign(getStudent(db, id), cleanStudent(input, ctx.now))
}

/** Ngừng dạy: bỏ lịch tương lai và hủy yêu cầu đang chờ, giữ lại lịch sử và học phí. */
export function setStudentActive(db: DB, ctx: Ctx, id: string, active: boolean) {
  assertTeacher(ctx)
  const s = getStudent(db, id)
  s.active = active
  if (active) return
  for (const slot of db.slots.filter((x) => x.studentId === id)) endSlot(db, slot, ctx.now.date, ctx.now)
  db.lessons = db.lessons.filter(
    (l) => l.studentId !== id || l.status !== 'pending' || isPast(l.date, l.start, ctx.now),
  )
  for (const r of db.requests)
    if (r.studentId === id && r.status === 'pending') {
      r.status = 'cancelled'
      r.updatedAt = ctx.now.iso
      r.history.push({ at: ctx.now.iso, by: 'teacher', action: 'cancel', note: 'Ngừng dạy' })
    }
  notify(db, ctx.now, id, 'schedule', 'Lịch học đã dừng', 'Giáo viên đã dừng các buổi học sắp tới.', '/ph/lich')
}

// ---------- Đơn giá ----------

export function setRate(db: DB, ctx: Ctx, studentId: string, amount: number, from: string) {
  assertTeacher(ctx)
  getStudent(db, studentId)
  checkAmount(amount)
  const lastPaid = db.payments
    .filter((p) => p.studentId === studentId && p.status === 'confirmed')
    .map((p) => p.month).sort().pop()
  if (lastPaid && from <= lastDayOf(lastPaid))
    throw new RuleError(`Kỳ ${fmtMonth(lastPaid)} đã thanh toán. Ngày áp dụng phải từ 01/${fmtMonth(addMonths(lastPaid, 1))}.`)
  const same = db.rates.find((r) => r.studentId === studentId && r.from === from)
  if (same) same.amount = amount
  else db.rates.push({ id: newId(), studentId, amount, from })
  notify(db, ctx.now, studentId, 'fee', 'Học phí thay đổi',
    `Đơn giá mới ${fmtMoney(amount)}/ca, áp dụng từ ${fmtDate(from)}.`, '/ph/hoc-phi')
}

export function removeFutureRate(db: DB, ctx: Ctx, rateId: string) {
  assertTeacher(ctx)
  const r = db.rates.find((x) => x.id === rateId)
  if (!r) return
  if (r.from <= ctx.now.date) throw new RuleError('Chỉ xóa được đơn giá chưa đến ngày áp dụng.')
  if (db.rates.filter((x) => x.studentId === r.studentId).length < 2)
    throw new RuleError('Mỗi học sinh cần ít nhất một đơn giá.')
  db.rates = db.rates.filter((x) => x.id !== rateId)
  notify(db, ctx.now, r.studentId, 'fee', 'Hủy thay đổi học phí',
    `Đơn giá ${fmtMoney(r.amount)}/ca dự kiến từ ${fmtDate(r.from)} không áp dụng nữa.`, '/ph/hoc-phi')
}

// ---------- Lịch cố định ----------

const assertSlotIdle = (db: DB, slotId: string) => {
  if (db.requests.some((r) => r.status === 'pending' && r.oldSlots.some((o) => o.id === slotId)))
    throw new RuleError('Lịch này đang có yêu cầu đổi chờ xử lý. Hãy xử lý yêu cầu trước.')
}

const findSlot = (db: DB, id: string) => {
  const slot = db.slots.find((s) => s.id === id)
  if (!slot) throw new RuleError('Không tìm thấy lịch cố định.')
  return slot
}

export interface SlotInput extends WeeklyTime {
  from: string
  to?: string
}

const assertRange = (i: SlotInput) => {
  if (i.to && i.to < i.from) throw new RuleError('Ngày kết thúc phải sau ngày bắt đầu áp dụng.')
}

export function addSlot(db: DB, ctx: Ctx, studentId: string, i: SlotInput) {
  assertTeacher(ctx)
  if (!getStudent(db, studentId).active) throw new RuleError('Học sinh đang ngừng học.')
  if (i.from < ctx.now.date) throw new RuleError('Ngày bắt đầu áp dụng không được ở quá khứ.')
  assertRange(i)
  assertFree(db, [{ type: 'weekly', ...i }], 'teacher')
  db.slots.push({ id: newId(), studentId, ...i })
  ensureLessons(db, ctx.now.date)
  notify(db, ctx.now, studentId, 'schedule', 'Có lịch học cố định mới',
    `${fmtWeekly(i)}, từ ${fmtDate(i.from)}.`, '/ph/lich')
}

export function updateSlot(db: DB, ctx: Ctx, slotId: string, i: SlotInput) {
  assertTeacher(ctx)
  const slot = findSlot(db, slotId)
  assertSlotIdle(db, slotId)
  if (i.from <= ctx.now.date) throw new RuleError('Lịch mới phải áp dụng từ ngày mai trở đi.')
  assertRange(i)
  assertFree(db, [{ type: 'weekly', ...i }], 'teacher', { slotIds: [slotId] })
  const before = fmtWeekly(slot)
  replaceSlots(db, [{ oldId: slotId, time: i, to: i.to }], i.from, ctx.now)
  notify(db, ctx.now, slot.studentId, 'schedule', 'Lịch học cố định thay đổi',
    `${before} → ${fmtWeekly(i)}, từ ${fmtDate(i.from)}.`, '/ph/lich')
}

export function removeSlot(db: DB, ctx: Ctx, slotId: string) {
  assertTeacher(ctx)
  const slot = findSlot(db, slotId)
  assertSlotIdle(db, slotId)
  endSlot(db, slot, ctx.now.date, ctx.now)
  notify(db, ctx.now, slot.studentId, 'schedule', 'Đã bỏ một lịch cố định',
    `${fmtWeekly(slot)} không còn áp dụng.`, '/ph/lich')
}

// ---------- Buổi học ----------

export function setLessonStatus(db: DB, ctx: Ctx, lessonId: string, status: LessonStatus, offReason = '') {
  assertTeacher(ctx)
  const l = db.lessons.find((x) => x.id === lessonId)
  if (!l) throw new RuleError('Không tìm thấy buổi học.')
  if (isLocked(db, l.studentId, l.date))
    throw new RuleError(`Kỳ ${fmtMonth(monthOf(l.date))} đã thanh toán nên không đổi được trạng thái buổi học.`)
  if (status === 'done' && l.date > ctx.now.date) throw new RuleError('Buổi học chưa diễn ra nên chưa thể đánh dấu "Đã dạy".')
  if (status === 'off') l.offReason = need(offReason, 'lý do nghỉ')
  else if (l.status === 'off') {
    // Khung giờ của buổi nghỉ có thể đã được xếp cho ca khác.
    assertFree(db, [{ type: 'once', date: l.date, start: l.start, end: l.end }], 'teacher', { lessonId })
    delete l.offReason
  }
  const wasOff = l.status === 'off'
  l.status = status
  const when = `${fmtDayFull(l.date)}, ${fmtRange(l)}`
  if (status === 'off') notify(db, ctx.now, l.studentId, 'schedule', 'Buổi học được nghỉ', `${when}. Lý do: ${l.offReason}.`, '/ph/lich')
  else if (wasOff) notify(db, ctx.now, l.studentId, 'schedule', 'Buổi học không còn nghỉ', `${when} đã chuyển thành "${status === 'done' ? 'Đã dạy' : 'Chưa dạy'}".`, '/ph/lich')
}

export function setLessonNote(db: DB, ctx: Ctx, lessonId: string, note: string) {
  assertTeacher(ctx)
  const l = db.lessons.find((x) => x.id === lessonId)
  if (!l) throw new RuleError('Không tìm thấy buổi học.')
  l.note = note.trim() || undefined
}

// ---------- Học tập ----------

export function setProgress(
  db: DB, ctx: Ctx, studentId: string, p: Pick<Student, 'semester' | 'program' | 'currentLesson'>,
) {
  assertTeacher(ctx)
  const s = getStudent(db, studentId)
  s.semester = p.semester
  s.program = p.program.trim()
  s.currentLesson = need(p.currentLesson, 'bài đang học')
  notify(db, ctx.now, studentId, 'content', 'Cập nhật tiến độ học tập', `Đang học: ${s.currentLesson}.`, '/ph/hoc-tap')
}

export function finishCurrentLesson(db: DB, ctx: Ctx, studentId: string) {
  assertTeacher(ctx)
  const s = getStudent(db, studentId)
  if (!s.currentLesson) throw new RuleError('Chưa có bài đang học.')
  s.doneLessons.unshift({ id: newId(), title: s.currentLesson })
  notify(db, ctx.now, studentId, 'content', 'Đã học xong một bài', `${s.currentLesson}.`, '/ph/hoc-tap')
  s.currentLesson = ''
}

export function removeDoneLesson(db: DB, ctx: Ctx, studentId: string, id: string) {
  assertTeacher(ctx)
  const s = getStudent(db, studentId)
  s.doneLessons = s.doneLessons.filter((x) => x.id !== id)
}

export function setNextLesson(db: DB, ctx: Ctx, studentId: string, n: Omit<NextLesson, 'updatedAt'>) {
  assertTeacher(ctx)
  getStudent(db, studentId).next = {
    content: need(n.content, 'nội dung buổi tới'),
    knowledge: n.knowledge.trim(),
    activities: n.activities.trim(),
    prepare: n.prepare.trim(),
    updatedAt: ctx.now.iso,
  }
  notify(db, ctx.now, studentId, 'content', 'Nội dung buổi học tới',
    n.content.trim() + (n.prepare.trim() ? '. Có đồ dùng cần chuẩn bị.' : ''), '/ph')
}

export interface HomeworkInput {
  type: HomeworkType
  title: string
  detail: string
  due?: string
}

export function saveHomework(db: DB, ctx: Ctx, studentId: string, i: HomeworkInput, id?: string) {
  assertTeacher(ctx)
  getStudent(db, studentId)
  const data = { type: i.type, title: need(i.title, 'tên bài'), detail: i.detail.trim(), due: i.due }
  const found = db.homework.find((h) => h.id === id && h.studentId === studentId)
  if (id && !found) throw new RuleError('Bài này đã bị xóa.')
  if (found) Object.assign(found, data)
  else db.homework.unshift({ id: newId(), studentId, ...data, done: false, createdAt: ctx.now.iso })
  notify(db, ctx.now, studentId, 'homework', found ? 'Bài tập được cập nhật' : 'Có bài tập mới',
    data.title + (data.due ? `. Hạn ${fmtDate(data.due)}.` : '.'), '/ph/hoc-tap')
}

export function removeHomework(db: DB, ctx: Ctx, id: string) {
  assertTeacher(ctx)
  db.homework = db.homework.filter((h) => h.id !== id)
}

export function toggleHomework(db: DB, ctx: Ctx, id: string): Homework {
  const h = db.homework.find((x) => x.id === id)
  if (!h) throw new RuleError('Bài này đã bị xóa.')
  assertOwn(ctx, h.studentId)
  h.done = !h.done
  if (h.done && ctx.actor.role === 'parent')
    notify(db, ctx.now, 'teacher', 'homework', `${getStudent(db, h.studentId).name} đã xong bài`, `${h.title}.`,
      `/gv/hoc-sinh/${h.studentId}?tab=hoc-tap`)
  return h
}

// ---------- Học phí ----------

function payablePeriod(db: DB, ctx: Ctx, studentId: string, month: string) {
  const p = getPeriod(db, studentId, month, ctx.now.date)
  if (p.status === 'paid') throw new RuleError('Kỳ này đã thanh toán rồi.')
  if (p.status === 'not_due') throw new RuleError('Kỳ này chưa kết thúc nên chưa thể thanh toán.')
  if (p.total <= 0) throw new RuleError('Kỳ này không phát sinh học phí.')
  return p
}

export function claimPayment(db: DB, ctx: Ctx, studentId: string, month: string) {
  assertOwn(ctx, studentId)
  const p = payablePeriod(db, ctx, studentId, month)
  if (p.status === 'waiting') throw new RuleError('Bạn đã báo thanh toán, đang chờ giáo viên xác nhận.')
  db.payments = db.payments.filter((x) => x !== p.payment)
  db.payments.push({
    id: newId(), studentId, month, status: 'claimed', claimedAt: ctx.now.iso, claimedAmount: p.total,
  })
  notify(db, ctx.now, 'teacher', 'fee', 'Phụ huynh báo đã thanh toán',
    `${getStudent(db, studentId).name}: ${fmtMoney(p.total)}, kỳ ${fmtMonth(month)}.`, `/gv/thu-nhap/${studentId}`)
}

export interface ReceiptInput {
  amount: number
  date: string
  time: string
  note: string
}

/** Xác nhận đã nhận tiền, kể cả khi phụ huynh chưa bấm báo (ví dụ đưa tiền mặt). */
export function confirmPayment(db: DB, ctx: Ctx, studentId: string, month: string, r: ReceiptInput) {
  assertTeacher(ctx)
  const p = payablePeriod(db, ctx, studentId, month)
  checkAmount(r.amount)
  if (r.date > ctx.now.date || (r.date === ctx.now.date && r.time > ctx.now.time))
    throw new RuleError('Thời gian nhận tiền không được ở tương lai.')
  if (r.amount !== p.total && !r.note.trim())
    throw new RuleError(`Số tiền khác với học phí ${fmtMoney(p.total)}. Vui lòng ghi chú lý do.`)
  const old = findPayment(db, studentId, month)
  db.payments = db.payments.filter((x) => x !== old)
  db.payments.push({
    id: old?.id ?? newId(), studentId, month, status: 'confirmed', claimedAt: old?.claimedAt,
    claimedAmount: old?.claimedAmount, total: p.total, receivedAmount: r.amount, receivedDate: r.date,
    receivedTime: r.time, note: r.note.trim() || undefined,
  })
  notify(db, ctx.now, studentId, 'fee', 'Giáo viên đã nhận học phí',
    `Kỳ ${fmtMonth(month)}: đã nhận ${fmtMoney(r.amount)}. Cảm ơn phụ huynh.`, '/ph/hoc-phi')
}

/** Chưa thấy tiền về: trả kỳ học phí về trạng thái theo ngày. */
export function rejectPayment(db: DB, ctx: Ctx, studentId: string, month: string, note: string) {
  assertTeacher(ctx)
  const p = findPayment(db, studentId, month)
  if (p?.status !== 'claimed') throw new RuleError('Khoản này không ở trạng thái chờ xác nhận.')
  p.note = need(note, 'lời nhắn cho phụ huynh')
  p.status = 'rejected'
  notify(db, ctx.now, studentId, 'fee', 'Giáo viên chưa nhận được tiền', `Kỳ ${fmtMonth(month)}: ${p.note}`,
    `/ph/thanh-toan/${month}`)
}

/** Nhắc học phí đến hạn và quá hạn, mỗi kỳ mỗi loại một lần. */
export function feeReminders(db: DB, now: Now) {
  for (const s of db.students)
    for (const p of listPeriods(db, s.id, now.date)) {
      if (p.status !== 'due' && p.status !== 'overdue') continue
      const late = p.status === 'overdue'
      notify(db, now, s.id, 'fee', late ? 'Học phí đã quá hạn' : 'Học phí đến hạn thanh toán',
        `Kỳ ${fmtMonth(p.month)}: ${fmtMoney(p.total)}${late ? '' : `, hạn đến hết 05/${fmtMonth(addMonths(p.month, 1))}`}.`,
        `/ph/thanh-toan/${p.month}`, `${p.status}|${s.id}|${p.month}`)
    }
}

// ---------- Thông báo ----------

export const inboxOf = (ctx: Pick<Ctx, 'actor'>) => (ctx.actor.role === 'teacher' ? 'teacher' : ctx.actor.studentId)

export function markRead(db: DB, ctx: Ctx, id?: string) {
  const to = inboxOf(ctx)
  for (const n of db.notices) if (n.to === to && (!id || n.id === id)) n.read = true
}

/** Việc chạy mỗi khi mở ứng dụng hoặc sang ngày mới. */
export function dailyTick(db: DB, now: Now) {
  ensureLessons(db, now.date)
  feeReminders(db, now)
}

export const tomorrow = (now: Now) => addDays(now.date, 1)
