import { listPeriods, priceAt } from '../domain/fees'
import { availability, slotIsLive, type Avail, type Candidate, type Ignore } from '../domain/schedule'
import type { DB, Now } from '../domain/types'

/**
 * Toàn bộ dữ liệu mà phụ huynh được phép thấy, đã lọc theo con của họ.
 * Màn hình phụ huynh chỉ đọc từ đây, không đọc thẳng DB. Khi có backend, đây là hình dạng của API phụ huynh.
 */
export function buildParentView(db: DB, studentId: string, now: Now) {
  const student = db.students.find((s) => s.id === studentId)
  if (!student) return null
  const mine = <T extends { studentId: string }>(list: T[]) => list.filter((x) => x.studentId === studentId)
  const { pin: _pin, ...teacher } = db.teacher
  return {
    now,
    student,
    teacher,
    price: priceAt(db.rates, studentId, now.date),
    slots: mine(db.slots).filter((s) => slotIsLive(s, now.date)).sort((a, b) => a.weekday - b.weekday),
    lessons: mine(db.lessons).sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1)),
    homework: mine(db.homework),
    requests: mine(db.requests),
    periods: listPeriods(db, studentId, now.date),
    /** Lịch giáo viên: chỉ trả về trống / đã có lịch / đang chờ. */
    avail: (c: Candidate, ignore?: Ignore): Avail => availability(db, c, now, ignore),
  }
}

export type ParentView = NonNullable<ReturnType<typeof buildParentView>>
