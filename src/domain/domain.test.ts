import { beforeEach, describe, expect, it } from 'vitest'
import { buildParentView } from '../data/parentView'
import {
  addSlot, addStudent, claimPayment, confirmPayment, rejectPayment, removeSlot, setLessonStatus, setRate, toggleHomework, updateSlot,
} from './actions'
import { getPeriod, statusByDate } from './fees'
import { acceptRequest, cancelRequest, counterRequest, rejectRequest, requestChange, requestMakeup } from './requests'
import { availability, dayItems, ensureLessons, findConflict } from './schedule'
import { createSeed } from './seed'
import { addDays, fmtMoney, maskDate, parseDmy, vnNow, weekdayOf } from './time'
import type { Ctx, DB, LessonStatus, Now } from './types'

const nowAt = (date: string, time = '12:00'): Now => vnNow(new Date(`${date}T${time}:00+07:00`))
const teacher = (now: Now): Ctx => ({ now, actor: { role: 'teacher' } })
const parent = (now: Now, studentId = 'a'): Ctx => ({ now, actor: { role: 'parent', studentId } })

// 2026-06-15 là Thứ 2
const NOW = nowAt('2026-06-15')
let db: DB
let T: Ctx
let P: Ctx

function emptyDb(): DB {
  return {
    ...createSeed(NOW), students: [], rates: [], slots: [], lessons: [], homework: [], requests: [], payments: [], notices: [],
  }
}
const addKid = (id: string, name: string) => {
  db.students.push({
    id, name, dob: '2012-01-01', grade: 'Lớp 8', subject: 'Toán', parentName: 'PH', parentPhone: '0900', code: '123456', active: true,
    createdDate: '2026-05-01', semester: 'Học kỳ I', program: '', currentLesson: '', doneLessons: [],
  })
  db.rates.push({ id: `rate-${id}`, studentId: id, amount: 200_000, from: '2026-05-01' })
}
const lesson = (date: string, status: LessonStatus, kind: 'fixed' | 'makeup' = 'fixed', studentId = 'a') => {
  const id = `${studentId}-${date}-${kind}`
  db.lessons.push({ id, studentId, date, start: '17:00', end: '18:30', kind, status })
  return id
}
const mon = { weekday: 1, start: '17:00', end: '18:30' }
const wed = { weekday: 3, start: '17:00', end: '18:30' }

beforeEach(() => {
  db = emptyDb()
  addKid('a', 'Bé An')
  addKid('b', 'Bé Bình')
  T = teacher(NOW)
  P = parent(NOW)
})

describe('tính học phí', () => {
  it('chỉ tính buổi Đã dạy, kể cả học bù', () => {
    lesson('2026-06-01', 'done')
    lesson('2026-06-03', 'done', 'makeup')
    lesson('2026-06-08', 'off')
    lesson('2026-06-10', 'pending')
    lesson('2026-06-11', 'pending', 'makeup')
    lesson('2026-05-30', 'done')
    lesson('2026-06-02', 'done', 'fixed', 'b')
    const p = getPeriod(db, 'a', '2026-06', NOW.date)
    expect([p.count, p.makeupCount, p.offCount, p.total]).toEqual([2, 1, 1, 400_000])
  })

  it('đổi trạng thái thì tiền tự tính lại', () => {
    const id = lesson('2026-06-15', 'pending')
    const total = () => getPeriod(db, 'a', '2026-06', NOW.date).total
    expect(total()).toBe(0)
    setLessonStatus(db, T, id, 'done')
    expect(total()).toBe(200_000)
    expect(() => setLessonStatus(db, T, id, 'off')).toThrow('lý do')
    expect(total()).toBe(200_000)
    setLessonStatus(db, T, id, 'off', 'Con ốm')
    expect(total()).toBe(0)
  })

  it('không đánh dấu Đã dạy cho buổi ở tương lai', () => {
    const id = lesson('2026-06-16', 'pending')
    expect(() => setLessonStatus(db, T, id, 'done')).toThrow('chưa diễn ra')
  })
})

describe('đổi đơn giá', () => {
  it('không ảnh hưởng buổi trước ngày áp dụng, đúng từ ngày áp dụng', () => {
    lesson('2026-06-01', 'done')
    lesson('2026-06-09', 'done')
    lesson('2026-06-10', 'done')
    setRate(db, T, 'a', 250_000, '2026-06-10')
    const p = getPeriod(db, 'a', '2026-06', NOW.date)
    expect(p.lines).toEqual([
      { price: 200_000, count: 2, amount: 400_000 },
      { price: 250_000, count: 1, amount: 250_000 },
    ])
    expect(p.total).toBe(650_000)
  })

  it('không cho áp dụng vào kỳ đã thanh toán', () => {
    lesson('2026-05-04', 'done')
    confirmPayment(db, T, 'a', '2026-05', { amount: 200_000, date: '2026-06-01', time: '08:00', note: '' })
    expect(() => setRate(db, T, 'a', 300_000, '2026-05-31')).toThrow('01/06/2026')
    setRate(db, T, 'a', 300_000, '2026-06-01')
    expect(getPeriod(db, 'a', '2026-05', NOW.date).total).toBe(200_000)
  })
})

describe('trạng thái kỳ học phí', () => {
  it.each([
    ['2026-05-31', 'not_due'], ['2026-06-01', 'due'], ['2026-06-05', 'due'], ['2026-06-06', 'overdue'],
  ])('kỳ 05/2026 vào ngày %s là %s', (today, want) => expect(statusByDate('2026-05', today)).toBe(want))

  it('đúng qua giao thừa', () => {
    expect(statusByDate('2026-12', '2026-12-31')).toBe('not_due')
    expect(statusByDate('2026-12', '2027-01-05')).toBe('due')
    expect(statusByDate('2026-12', '2027-01-06')).toBe('overdue')
  })

  it('báo đã trả → chờ xác nhận → đã thanh toán → khóa buổi học', () => {
    const id = lesson('2026-05-04', 'done')
    const status = () => getPeriod(db, 'a', '2026-05', NOW.date).status
    expect(status()).toBe('overdue')
    claimPayment(db, P, 'a', '2026-05')
    expect(status()).toBe('waiting')
    setLessonStatus(db, T, id, 'done') // chưa khóa
    expect(() => confirmPayment(db, P, 'a', '2026-05', { amount: 200_000, date: '2026-06-15', time: '09:00', note: '' })).toThrow('Chỉ giáo viên')
    confirmPayment(db, T, 'a', '2026-05', { amount: 200_000, date: '2026-06-15', time: '09:00', note: '' })
    expect(status()).toBe('paid')
    expect(() => setLessonStatus(db, T, id, 'off', 'x')).toThrow('đã thanh toán')
  })

  it('giáo viên báo chưa nhận được thì về trạng thái theo ngày và báo lại được', () => {
    lesson('2026-05-04', 'done')
    claimPayment(db, P, 'a', '2026-05')
    rejectPayment(db, T, 'a', '2026-05', 'Chưa thấy tiền về')
    expect(getPeriod(db, 'a', '2026-05', NOW.date).status).toBe('overdue')
    claimPayment(db, P, 'a', '2026-05')
    expect(db.payments).toHaveLength(1)
  })

  it('chưa hết tháng thì chưa thanh toán; phụ huynh không trả thay hồ sơ khác', () => {
    lesson('2026-06-01', 'done')
    lesson('2026-05-04', 'done', 'fixed', 'b')
    expect(() => claimPayment(db, P, 'a', '2026-06')).toThrow('chưa kết thúc')
    expect(() => claimPayment(db, P, 'b', '2026-05')).toThrow('không có quyền')
  })
})

describe('chống trùng lịch', () => {
  beforeEach(() => addSlot(db, T, 'a', { ...mon, from: '2026-06-15' }))

  it('lịch cố định chồng nhau bị chặn, sát giờ thì được', () => {
    expect(() => addSlot(db, T, 'b', { weekday: 1, start: '18:00', end: '19:30', from: '2026-07-01' })).toThrow('Trùng giờ')
    addSlot(db, T, 'b', { weekday: 1, start: '18:30', end: '20:00', from: '2026-06-15' })
    expect(db.slots).toHaveLength(2)
  })

  it('hai khoảng áp dụng không giao nhau thì không trùng', () => {
    const c = { type: 'weekly' as const, ...mon, from: '2026-07-01', to: '2026-07-31' }
    db.slots[0].to = '2026-06-30'
    db.lessons = db.lessons.filter((l) => l.date <= '2026-06-30')
    expect(findConflict(db, c)).toBeUndefined()
  })

  it('kiểm tra cả buổi xa hơn phần đã sinh sẵn', () => {
    const far = addDays('2026-06-15', 7 * 30)
    expect(weekdayOf(far)).toBe(1)
    expect(availability(db, { type: 'once', date: far, start: '17:30', end: '18:00' }, NOW)).toBe('busy')
  })

  it('buổi nghỉ trả lại khung giờ, và không thể khôi phục khi giờ đã xếp ca khác', () => {
    const l = db.lessons.find((x) => x.date === '2026-06-22')!
    setLessonStatus(db, T, l.id, 'off', 'Bận')
    const req = requestMakeup(db, T, 'b', { type: 'once', date: '2026-06-22', start: '17:30', end: '19:00' })
    expect(() => setLessonStatus(db, T, l.id, 'pending')).toThrow('Trùng giờ')
    acceptRequest(db, parent(NOW, 'b'), req)
    expect(() => setLessonStatus(db, T, l.id, 'pending')).toThrow('Trùng giờ')
  })

  it('khung giờ chờ xác nhận được giữ chỗ, hủy hoặc từ chối thì trả lại', () => {
    const p = { type: 'once' as const, date: '2026-06-17', start: '17:00', end: '18:30' }
    const id = requestMakeup(db, P, 'a', p)
    expect(availability(db, p, NOW)).toBe('held')
    expect(() => requestMakeup(db, parent(NOW, 'b'), 'b', p)).toThrow('giữ chỗ')
    expect(() => addSlot(db, T, 'b', { ...wed, from: '2026-06-16' })).toThrow('Trùng giờ')
    cancelRequest(db, P, id)
    expect(availability(db, p, NOW)).toBe('free')
    const id2 = requestMakeup(db, P, 'a', p)
    expect(() => rejectRequest(db, T, id2, ' ')).toThrow('lý do')
    rejectRequest(db, T, id2, 'Bận')
    expect(availability(db, p, NOW)).toBe('free')
  })

  it('kiểm tra lại khi đồng ý', () => {
    const p = { type: 'once' as const, date: '2026-06-17', start: '17:00', end: '18:30' }
    const id = requestMakeup(db, P, 'a', p)
    lesson('2026-06-17', 'pending', 'fixed', 'b') // dữ liệu bị chen ngang
    expect(() => acceptRequest(db, T, id)).toThrow('Trùng giờ')
  })

  it('thông báo lỗi cho phụ huynh không lộ tên học sinh khác', () => {
    try {
      requestMakeup(db, parent(NOW, 'b'), 'b', { type: 'once', date: '2026-06-22', start: '17:00', end: '18:00' })
      expect.unreachable()
    } catch (e) {
      expect((e as Error).message).not.toContain('An')
    }
  })
})

describe('luồng yêu cầu', () => {
  beforeEach(() => addSlot(db, T, 'a', { ...mon, from: '2026-06-15' }))

  it('học bù: đề xuất → giờ khác → đồng ý', () => {
    const id = requestMakeup(db, P, 'a', { type: 'once', date: '2026-06-17', start: '17:00', end: '18:30' })
    expect(() => acceptRequest(db, P, id)).toThrow('chờ bên kia')
    const alt = { type: 'once' as const, date: '2026-06-18', start: '19:00', end: '20:30' }
    counterRequest(db, T, id, alt)
    expect(db.lessons.some((l) => l.kind === 'makeup')).toBe(false)
    acceptRequest(db, P, id)
    expect(db.lessons.filter((l) => l.kind === 'makeup')).toMatchObject([{ date: '2026-06-18', start: '19:00', status: 'pending' }])
    expect(() => acceptRequest(db, P, id)).toThrow('đã được xử lý')
  })

  it('bị từ chối vẫn đề xuất lại được', () => {
    const id = requestMakeup(db, T, 'a', { type: 'once', date: '2026-06-17', start: '17:00', end: '18:30' })
    rejectRequest(db, P, id, 'Con bận')
    expect(() => counterRequest(db, P, id, { type: 'once', date: '2026-06-18', start: '17:00', end: '18:30' })).toThrow('Chưa đến lượt')
    counterRequest(db, T, id, { type: 'once', date: '2026-06-18', start: '17:00', end: '18:30' })
    expect(db.requests[0]).toMatchObject({ status: 'pending', turn: 'parent' })
  })

  it('đổi lịch cố định chỉ có hiệu lực sau khi đồng ý, và chỉ đổi buổi Chưa dạy tương lai', () => {
    const today = db.lessons.find((l) => l.date === '2026-06-15')!
    setLessonStatus(db, T, today.id, 'done')
    const before = JSON.stringify(db.lessons)
    const slot = db.slots[0].id
    const id = requestChange(db, P, 'a', [slot], { type: 'weekly', from: '2026-06-22', slots: [wed] })
    expect(JSON.stringify(db.lessons)).toBe(before)
    expect(() => removeSlot(db, T, slot)).toThrow('chờ xử lý')
    acceptRequest(db, T, id)
    const dates = db.lessons.map((l) => l.date).sort().slice(0, 3)
    expect(dates).toEqual(['2026-06-15', '2026-06-24', '2026-07-01'])
    expect(db.lessons.find((l) => l.date === '2026-06-15')!.status).toBe('done')
  })

  it('giáo viên đổi giờ: ngày đã báo nghỉ vẫn nghỉ', () => {
    setLessonStatus(db, T, db.lessons.find((l) => l.date === '2026-06-22')!.id, 'off', 'Nghỉ lễ')
    updateSlot(db, T, db.slots[0].id, { weekday: 1, start: '19:00', end: '20:30', from: '2026-06-16' })
    expect(dayItems(db, '2026-06-22')).toHaveLength(1)
    expect(db.lessons.filter((l) => l.date === '2026-06-29')).toMatchObject([{ start: '19:00' }])
    const n = db.lessons.length
    ensureLessons(db, NOW.date)
    expect(db.lessons).toHaveLength(n)
  })
})

describe('phân quyền', () => {
  it('dữ liệu phụ huynh nhận được không chứa học sinh khác', () => {
    const seed = createSeed(NOW)
    const view = buildParentView(seed, 'hs-minhanh', NOW)!
    const text = JSON.stringify(view)
    for (const s of seed.students.filter((x) => x.id !== 'hs-minhanh')) {
      expect(text).not.toContain(s.name)
      expect(text).not.toContain(s.id)
    }
    expect(text).not.toContain(seed.teacher.pin)
  })

  it('phụ huynh không sửa được bài tập hay yêu cầu của em khác', () => {
    const seed = createSeed(NOW)
    const me = parent(NOW, 'hs-minhanh')
    expect(() => toggleHomework(seed, me, 'h5')).toThrow('không có quyền')
    expect(() => cancelRequest(seed, me, 'yc-doilich')).toThrow('Không tìm thấy')
    expect(() => addStudent(seed, me, {} as never, 1)).toThrow('Chỉ giáo viên')
  })
})

describe('dữ liệu mẫu', () => {
  it('đủ tình huống và không trùng giờ với bất kỳ ngày nào trong năm', () => {
    for (let i = 0; i < 366; i++) {
      const now = nowAt(addDays('2027-12-20', i), '00:30')
      const d = createSeed(now)
      const live = d.lessons.filter((l) => l.status !== 'off')
      const byDate = new Map<string, typeof live>()
      for (const l of live) byDate.set(l.date, [...(byDate.get(l.date) ?? []), l])
      for (const day of byDate.values())
        day.sort((a, b) => (a.start < b.start ? -1 : 1)).forEach((l, k) => k && expect(day[k - 1].end <= l.start).toBe(true))
      expect((byDate.get(now.date) ?? []).length).toBeGreaterThanOrEqual(2)
      const st = d.students.map((s) => getPeriod(d, s.id, addDays(`${now.date.slice(0, 7)}-01`, -1).slice(0, 7), now.date).status)
      expect(st[0]).toBe(Number(now.date.slice(8)) <= 5 ? 'due' : 'overdue')
      expect(st.slice(1)).toEqual(['waiting', 'paid', 'paid'])
      const p = d.requests[0].proposal
      if (p.type === 'weekly') expect(findConflict(d, { type: 'weekly', from: p.from, ...p.slots[0] }, { requestId: d.requests[0].id })).toBeUndefined()
    }
  }, 60_000)
})

describe('định dạng', () => {
  it('ngày, tiền, múi giờ', () => {
    expect(parseDmy('31/02/2026')).toBeNull()
    expect(parseDmy('5/6/2026')).toBe('2026-06-05')
    const type = (keys: string) => [...keys].reduce((v, k) => maskDate(v + k), '')
    expect([type('05062014'), type('5/6/2014'), type('05/06/2014')]).toEqual(Array(3).fill('05/06/2014'))
    expect(fmtMoney(200000)).toBe('200.000\u00a0₫')
    expect(vnNow(new Date('2026-06-30T17:30:00Z'))).toMatchObject({ date: '2026-07-01', time: '00:30' })
  })
})
