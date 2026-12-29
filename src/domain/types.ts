/** Ngày dạng 'YYYY-MM-DD', giờ dạng 'HH:mm', tháng dạng 'YYYY-MM' (giờ Việt Nam). */
export type Role = 'teacher' | 'parent'

export type Actor = { role: 'teacher' } | { role: 'parent'; studentId: string }

export interface Now {
  date: string
  time: string
  iso: string
}

/** Ngữ cảnh của một thao tác: ai làm, vào lúc nào. */
export interface Ctx {
  now: Now
  actor: Actor
}

export interface NextLesson {
  content: string
  knowledge: string
  activities: string
  prepare: string
  updatedAt: string
}

export interface Student {
  id: string
  name: string
  dob: string
  grade: string
  subject: string
  parentName: string
  parentPhone: string
  code: string
  active: boolean
  /** Học sinh mẫu: màn đăng nhập hiện sẵn mã. */
  demo?: boolean
  createdDate: string
  semester: string
  program: string
  currentLesson: string
  doneLessons: { id: string; title: string }[]
  next?: NextLesson
}

export interface Rate {
  id: string
  studentId: string
  amount: number
  from: string
}

export interface WeeklyTime {
  /** 1 = Thứ 2 … 7 = Chủ nhật */
  weekday: number
  start: string
  end: string
}

export interface FixedSlot extends WeeklyTime {
  id: string
  studentId: string
  from: string
  to?: string
  /** Các ngày không sinh buổi (ngày đã báo nghỉ theo lịch cũ trước khi đổi giờ). */
  skipDates?: string[]
}

export type LessonStatus = 'pending' | 'done' | 'off'

export interface Lesson {
  id: string
  studentId: string
  date: string
  start: string
  end: string
  kind: 'fixed' | 'makeup'
  status: LessonStatus
  slotId?: string
  missedLessonId?: string
  offReason?: string
  note?: string
}

export type HomeworkType = 'homework' | 'memorize' | 'review'

export interface Homework {
  id: string
  studentId: string
  type: HomeworkType
  title: string
  detail: string
  due?: string
  done: boolean
  createdAt: string
}

export type Proposal =
  | { type: 'once'; date: string; start: string; end: string }
  | { type: 'weekly'; from: string; slots: WeeklyTime[] }

export interface RequestEvent {
  at: string
  by: Role
  action: 'propose' | 'counter' | 'accept' | 'reject' | 'cancel'
  proposal?: Proposal
  note?: string
}

export interface ScheduleRequest {
  id: string
  studentId: string
  kind: 'change' | 'makeup'
  status: 'pending' | 'accepted' | 'rejected' | 'cancelled'
  /** Bên đang cần trả lời. */
  turn: Role
  proposal: Proposal
  /** Lịch cũ sẽ được thay, cùng thứ tự với proposal.slots (chỉ với yêu cầu đổi lịch). */
  oldSlots: (WeeklyTime & { id: string })[]
  missedLessonId?: string
  createdAt: string
  updatedAt: string
  history: RequestEvent[]
}

export interface Payment {
  id: string
  studentId: string
  month: string
  status: 'claimed' | 'confirmed' | 'rejected'
  claimedAt?: string
  claimedAmount?: number
  /** Chốt lại khi giáo viên xác nhận. */
  total?: number
  receivedAmount?: number
  receivedDate?: string
  receivedTime?: string
  note?: string
}

export type NoticeType = 'schedule' | 'makeup' | 'homework' | 'content' | 'fee'

export interface Notice {
  id: string
  /** 'teacher' hoặc mã học sinh (gửi cho phụ huynh em đó). */
  to: string
  type: NoticeType
  title: string
  body: string
  link: string
  at: string
  read: boolean
  /** Khóa chống gửi trùng (nhắc học phí). */
  key?: string
}

export interface TeacherInfo {
  name: string
  pin: string
  bank: string
  accountNo: string
  accountName: string
}

export interface DB {
  version: number
  seedDate: string
  /** Đã có người thao tác hay chưa. Chưa thì sang ngày mới sẽ tự sinh lại dữ liệu mẫu. */
  touched: boolean
  teacher: TeacherInfo
  students: Student[]
  rates: Rate[]
  slots: FixedSlot[]
  lessons: Lesson[]
  homework: Homework[]
  requests: ScheduleRequest[]
  payments: Payment[]
  notices: Notice[]
}

/** Lỗi do vi phạm quy tắc nghiệp vụ, thông điệp hiện thẳng cho người dùng. */
export class RuleError extends Error {}
