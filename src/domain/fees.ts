import { addMonths, minDate, monthOf } from './time'
import type { DB, Payment, Rate } from './types'

export type FeeStatus = 'not_due' | 'due' | 'overdue' | 'waiting' | 'paid' | 'none'

export interface FeeLine {
  price: number
  count: number
  amount: number
}

export interface Period {
  studentId: string
  month: string
  /** Số ca "Đã dạy" (gồm cả học bù). */
  count: number
  makeupCount: number
  offCount: number
  /** Tách theo đơn giá, vì trong tháng có thể đổi giá. */
  lines: FeeLine[]
  total: number
  status: FeeStatus
  payment?: Payment
}

/** Đơn giá có hiệu lực vào một ngày: mức gần nhất có ngày áp dụng <= ngày đó. */
export function priceAt(rates: Rate[], studentId: string, date: string): number {
  const own = rates.filter((r) => r.studentId === studentId).sort((a, b) => (a.from < b.from ? -1 : 1))
  if (!own.length) return 0
  return (own.filter((r) => r.from <= date).pop() ?? own[0]).amount
}

/** Trạng thái chỉ theo ngày: trong tháng / ngày 1-5 tháng sau / từ ngày 6. */
export function statusByDate(month: string, today: string): 'not_due' | 'due' | 'overdue' {
  if (monthOf(today) <= month) return 'not_due'
  return today <= `${addMonths(month, 1)}-05` ? 'due' : 'overdue'
}

export const findPayment = (db: DB, studentId: string, month: string) =>
  db.payments.find((p) => p.studentId === studentId && p.month === month)

/** Kỳ đã thanh toán thì khóa trạng thái buổi học trong kỳ. */
export const isLocked = (db: DB, studentId: string, date: string) =>
  findPayment(db, studentId, monthOf(date))?.status === 'confirmed'

export function getPeriod(db: DB, studentId: string, month: string, today: string): Period {
  const lessons = db.lessons.filter((l) => l.studentId === studentId && monthOf(l.date) === month)
  const done = lessons.filter((l) => l.status === 'done').sort((a, b) => (a.date < b.date ? -1 : 1))
  const lines: FeeLine[] = []
  for (const l of done) {
    const price = priceAt(db.rates, studentId, l.date)
    const line = lines.find((x) => x.price === price)
    if (line) {
      line.count++
      line.amount += price
    } else lines.push({ price, count: 1, amount: price })
  }
  const payment = findPayment(db, studentId, month)
  const confirmed = payment?.status === 'confirmed'
  const total = confirmed && payment.total != null ? payment.total : lines.reduce((s, x) => s + x.amount, 0)

  let status: FeeStatus = statusByDate(month, today)
  if (confirmed) status = 'paid'
  else if (payment?.status === 'claimed') status = 'waiting'
  else if (status !== 'not_due' && total === 0) status = 'none'

  return {
    studentId,
    month,
    count: done.length,
    makeupCount: done.filter((l) => l.kind === 'makeup').length,
    offCount: lessons.filter((l) => l.status === 'off').length,
    lines,
    total,
    status,
    payment,
  }
}

/** Mọi kỳ từ khi bắt đầu học đến tháng hiện tại, mới nhất trước. */
export function listPeriods(db: DB, studentId: string, today: string): Period[] {
  const student = db.students.find((s) => s.id === studentId)
  if (!student) return []
  const first = db.lessons
    .filter((l) => l.studentId === studentId)
    .reduce((m, l) => minDate(m, l.date), minDate(student.createdDate, today))
  const out: Period[] = []
  for (let m = monthOf(today); m >= monthOf(first); m = addMonths(m, -1)) out.push(getPeriod(db, studentId, m, today))
  return out
}

/** Kỳ cần phụ huynh chú ý nhất: kỳ nợ cũ nhất, rồi kỳ chờ xác nhận, rồi tháng này. */
export function focusPeriod(periods: Period[]): Period {
  const old = [...periods].reverse()
  return (
    old.find((p) => p.status === 'overdue' || p.status === 'due') ??
    old.find((p) => p.status === 'waiting') ??
    periods[0]
  )
}
