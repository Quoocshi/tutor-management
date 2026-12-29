import { feeReminders, notify } from './actions'
import { getPeriod } from './fees'
import { ensureLessons } from './schedule'
import { addDays, addMonths, fmtDate, mondayOf, monthOf, vnNow, weekdayOf } from './time'
import type { DB, Homework, Lesson, Now, Student } from './types'

export const DB_VERSION = 1

const at = (date: string, time: string) => new Date(`${date}T${time}:00+07:00`).toISOString()

/** Dữ liệu mẫu hư cấu, mọi ngày đều tính từ ngày hiện tại. */
export function createSeed(now: Now): DB {
  const today = now.date
  const m0 = monthOf(today)
  const m1 = addMonths(m0, -1)
  const m2 = addMonths(m0, -2)
  const start = `${m2}-01`
  const yesterday = addDays(today, -1)

  const student = (s: Omit<Student, 'active' | 'demo' | 'createdDate' | 'doneLessons'> & { done: string[] }): Student => {
    const { done, ...rest } = s
    return {
      ...rest, active: true, demo: true, createdDate: start,
      doneLessons: done.map((title, i) => ({ id: `${s.id}-d${i}`, title })),
    }
  }
  const updatedAt = at(yesterday, '20:30')

  const db: DB = {
    version: DB_VERSION,
    seedDate: today,
    touched: false,
    teacher: {
      name: 'Cô Nguyễn Thu Hà', pin: '2468', bank: 'Ngân hàng Demo', accountNo: '0000 1234 5678', accountName: 'NGUYEN THU HA',
    },
    students: [
      student({
        id: 'hs-minhanh', name: 'Nguyễn Minh Anh', dob: '2013-04-12', grade: 'Lớp 8', subject: 'Toán', code: '111111',
        parentName: 'Chị Nguyễn Thanh Mai', parentPhone: '0900 000 001', semester: 'Học kỳ I', program: 'Toán 8',
        currentLesson: 'Bài 12: Hằng đẳng thức đáng nhớ',
        done: ['Bài 11: Nhân đa thức với đa thức', 'Bài 10: Nhân đơn thức với đa thức', 'Bài 9: Ôn tập chương I'],
        next: {
          content: 'Luyện tập hằng đẳng thức', knowledge: '7 hằng đẳng thức đáng nhớ\nPhân tích đa thức thành nhân tử',
          activities: 'Chữa bài tập về nhà\nLàm phiếu luyện tập số 5', prepare: 'Sách Toán 8 tập 1\nVở bài tập\nMáy tính cầm tay', updatedAt,
        },
      }),
      student({
        id: 'hs-giabao', name: 'Trần Gia Bảo', dob: '2016-09-03', grade: 'Lớp 5', subject: 'Tiếng Việt', code: '222222',
        parentName: 'Anh Trần Quốc Việt', parentPhone: '0900 000 002', semester: 'Học kỳ I', program: 'Tiếng Việt 5',
        currentLesson: 'Tập làm văn: Tả cảnh', done: ['Luyện từ và câu: Từ đồng nghĩa', 'Tập đọc: Kỳ diệu rừng xanh'],
        next: {
          content: 'Viết đoạn văn tả cảnh buổi sáng', knowledge: 'Lập dàn ý\nDùng từ gợi tả, so sánh, nhân hóa',
          activities: 'Viết đoạn mở bài và thân bài', prepare: 'Vở tập làm văn\nMột bức ảnh phong cảnh con thích', updatedAt,
        },
      }),
      student({
        id: 'hs-khanhlinh', name: 'Lê Khánh Linh', dob: '2012-01-25', grade: 'Lớp 9', subject: 'Tiếng Anh', code: '333333',
        parentName: 'Chị Lê Hồng Nhung', parentPhone: '0900 000 003', semester: 'Học kỳ I', program: 'Tiếng Anh 9',
        currentLesson: 'Unit 5: Our experiences', done: ['Unit 4: Remembering the past', 'Unit 3: Healthy living for teens'],
        next: {
          content: 'Thì hiện tại hoàn thành', knowledge: 'Cách dùng have/has + V3\nPhân biệt với quá khứ đơn',
          activities: 'Nói về một trải nghiệm đáng nhớ', prepare: 'Sách Tiếng Anh 9\nSổ từ vựng', updatedAt,
        },
      }),
      student({
        id: 'hs-tuankiet', name: 'Phạm Tuấn Kiệt', dob: '2010-07-18', grade: 'Lớp 11', subject: 'Vật lý', code: '444444',
        parentName: 'Anh Phạm Văn Long', parentPhone: '0900 000 004', semester: 'Học kỳ I', program: 'Vật lý 11',
        currentLesson: 'Bài 8: Mô tả sóng', done: ['Bài 7: Bài tập về dao động', 'Bài 6: Dao động tắt dần'],
        next: {
          content: 'Bài tập về sóng ngang, sóng dọc', knowledge: 'Bước sóng, tần số, tốc độ truyền sóng',
          activities: 'Giải 6 bài tập trong đề cương', prepare: 'Đề cương chương 2\nMáy tính cầm tay', updatedAt,
        },
      }),
    ],
    rates: [
      { id: 'r1', studentId: 'hs-minhanh', amount: 200_000, from: start },
      { id: 'r2', studentId: 'hs-giabao', amount: 180_000, from: start },
      { id: 'r3', studentId: 'hs-khanhlinh', amount: 250_000, from: start },
      { id: 'r4', studentId: 'hs-tuankiet', amount: 280_000, from: start },
      { id: 'r5', studentId: 'hs-tuankiet', amount: 300_000, from: `${m1}-15` },
    ],
    slots: [
      { id: 's1', studentId: 'hs-minhanh', weekday: 1, start: '17:30', end: '19:00', from: start },
      { id: 's2', studentId: 'hs-minhanh', weekday: 4, start: '17:30', end: '19:00', from: start },
      { id: 's3', studentId: 'hs-giabao', weekday: 2, start: '18:00', end: '19:30', from: start },
      { id: 's4', studentId: 'hs-giabao', weekday: 6, start: '09:00', end: '10:30', from: start },
      { id: 's5', studentId: 'hs-khanhlinh', weekday: 3, start: '17:30', end: '19:00', from: start },
      { id: 's6', studentId: 'hs-khanhlinh', weekday: 7, start: '09:00', end: '10:30', from: start },
      { id: 's7', studentId: 'hs-tuankiet', weekday: 5, start: '17:30', end: '19:00', from: start },
      { id: 's8', studentId: 'hs-tuankiet', weekday: 6, start: '14:00', end: '15:30', from: start },
    ],
    lessons: [],
    homework: [],
    requests: [],
    payments: [],
    notices: [],
  }

  // Buổi học: quá khứ là "Đã dạy", trừ vài buổi nghỉ.
  ensureLessons(db, today)
  for (const l of db.lessons) if (l.date < today) l.status = 'done'
  const past = (id: string) => db.lessons.filter((l) => l.studentId === id && l.date < today).sort((a, b) => (a.date < b.date ? -1 : 1))
  const setOff = (l: Lesson, reason: string) => {
    l.status = 'off'
    l.offReason = reason
    return l
  }
  const secondOf = (id: string) => past(id).filter((l) => monthOf(l.date) === m1)[1]
  const lastOf = (id: string) => past(id).pop()!

  // Tháng trước: Gia Bảo nghỉ một buổi và đã học bù ngay hôm sau.
  const baoOff = setOff(secondOf('hs-giabao'), 'Con bị sốt')
  db.lessons.push({
    id: 'l-bu-cu', studentId: 'hs-giabao', date: addDays(baoOff.date, 1), start: '19:30', end: '21:00', kind: 'makeup',
    status: 'done', missedLessonId: baoOff.id, note: `Học bù cho buổi ${fmtDate(baoOff.date)}`,
  })
  setOff(secondOf('hs-tuankiet'), 'Giáo viên bận việc gia đình')
  // Minh Anh vừa nghỉ, chưa có buổi bù: dùng để demo luồng đăng ký học bù.
  setOff(lastOf('hs-minhanh'), 'Con bị ốm')
  // Một buổi học bù đã thống nhất, diễn ra hôm nay.
  const todayMakeup = [2, 6].includes(weekdayOf(today)) ? 'hs-khanhlinh' : 'hs-giabao'
  const recentOff = setOff(lastOf(todayMakeup), 'Gia đình có việc bận')
  db.lessons.push({
    id: 'l-bu-homnay', studentId: todayMakeup, date: today, start: '19:30', end: '21:00', kind: 'makeup', status: 'pending',
    missedLessonId: recentOff.id, note: `Học bù cho buổi ${fmtDate(recentOff.date)}`,
  })

  // Yêu cầu đổi lịch đang chờ giáo viên.
  const proposal = {
    type: 'weekly' as const, from: addDays(mondayOf(today), 7), slots: [{ weekday: 4, start: '19:30', end: '21:00' }],
  }
  const askedAt = at(yesterday, '20:15')
  db.requests.push({
    id: 'yc-doilich', studentId: 'hs-khanhlinh', kind: 'change', status: 'pending', turn: 'teacher', proposal,
    oldSlots: [{ id: 's5', weekday: 3, start: '17:30', end: '19:00' }], createdAt: askedAt, updatedAt: askedAt,
    history: [{ at: askedAt, by: 'parent', action: 'propose', proposal, note: 'Thứ 4 con có lịch học bóng rổ ở trường.' }],
  })

  // Bài tập
  const hw = (id: string, studentId: string, type: Homework['type'], title: string, detail: string, dueIn?: number, done = false) =>
    db.homework.push({
      id, studentId, type, title, detail, done, createdAt: updatedAt, due: dueIn == null ? undefined : addDays(today, dueIn),
    })
  hw('h1', 'hs-minhanh', 'homework', 'Bài 2.7 đến 2.12 trang 41', 'Làm vào vở bài tập, trình bày đủ các bước.', 2)
  hw('h2', 'hs-minhanh', 'homework', 'Phiếu luyện tập số 4', 'Làm phần trắc nghiệm.', -1, true)
  hw('h3', 'hs-minhanh', 'memorize', '7 hằng đẳng thức đáng nhớ', 'Viết lại được mà không nhìn sách.', 3)
  hw('h4', 'hs-minhanh', 'review', 'Quy tắc nhân đa thức', 'Xem lại ví dụ 2 và 3 trong vở ghi.')
  hw('h5', 'hs-giabao', 'homework', 'Lập dàn ý tả cảnh công viên', 'Đủ mở bài, thân bài, kết bài.', 2)
  hw('h6', 'hs-giabao', 'memorize', 'Bài thơ "Trước cổng trời"', 'Thuộc hai khổ thơ đầu.', 4)
  hw('h7', 'hs-khanhlinh', 'homework', 'Workbook Unit 5, trang 38-39', 'Làm phần A và B.', 1)
  hw('h8', 'hs-khanhlinh', 'memorize', '20 từ vựng Unit 5', 'Nhớ nghĩa và cách phát âm.', 3)
  hw('h9', 'hs-tuankiet', 'homework', '5 bài tập về bước sóng', 'Bài 1 đến 5 trong đề cương.', 3)
  hw('h10', 'hs-tuankiet', 'review', 'Công thức dao động điều hòa', 'Ôn trước khi sang phần giao thoa.')

  // Học phí: tháng m2 đã thu hết; tháng trước có đủ các trạng thái.
  const total = (id: string, m: string) => getPeriod(db, id, m, today).total
  const paid = (id: string, m: string, date: string, note?: string) =>
    db.payments.push({
      id: `p-${id}-${m}`, studentId: id, month: m, status: 'confirmed', claimedAt: at(date, '07:00'), claimedAmount: total(id, m),
      total: total(id, m), receivedAmount: total(id, m), receivedDate: date, receivedTime: '07:30', note,
    })
  for (const s of db.students) paid(s.id, m2, `${m1}-03`)
  paid('hs-khanhlinh', m1, `${m0}-01`, 'Chuyển khoản')
  paid('hs-tuankiet', m1, `${m0}-01`, 'Tiền mặt')
  const claimed = total('hs-giabao', m1)
  const anHourAgo = new Date(new Date(now.iso).getTime() - 3600_000)
  db.payments.push({
    id: 'p-cho', studentId: 'hs-giabao', month: m1, status: 'claimed', claimedAt: anHourAgo.toISOString(), claimedAmount: claimed,
  })

  // Thông báo có sẵn (cũ trước, mới sau vì notify chèn lên đầu).
  const ago = (iso: string): Now => vnNow(new Date(iso))
  for (const s of db.students) {
    notify(db, ago(updatedAt), s.id, 'content', 'Nội dung buổi học tới', `${s.next!.content}. Có đồ dùng cần chuẩn bị.`, '/ph')
    notify(db, ago(updatedAt), s.id, 'homework', 'Có bài tập mới', `${db.homework.find((h) => h.studentId === s.id)!.title}.`, '/ph/hoc-tap')
  }
  notify(db, ago(askedAt), 'teacher', 'schedule', 'Yêu cầu đổi lịch cố định', 'Lê Khánh Linh: Thứ 5, 19:30 - 21:00.', '/gv/yeu-cau/yc-doilich')
  notify(db, vnNow(anHourAgo), 'teacher', 'fee', 'Phụ huynh báo đã thanh toán', 'Trần Gia Bảo vừa báo đã chuyển học phí.', '/gv/thu-nhap/hs-giabao')
  feeReminders(db, now)
  return db
}
