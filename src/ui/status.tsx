import type { FeeStatus, Period } from '../domain/fees'
import { fmtMoney } from '../domain/time'
import type { HomeworkType, LessonStatus, Role, ScheduleRequest } from '../domain/types'
import { Badge, type Tone } from './kit'

const LESSON: Record<LessonStatus, [Tone, string]> = {
  pending: ['blue', 'Chưa dạy'],
  done: ['green', 'Đã dạy'],
  off: ['gray', 'Nghỉ'],
}
export const LessonBadge = ({ status }: { status: LessonStatus }) => <Badge tone={LESSON[status][0]}>{LESSON[status][1]}</Badge>

const FEE: Record<FeeStatus, [Tone, string]> = {
  not_due: ['blue', 'Chưa đến hạn'],
  due: ['amber', 'Đến hạn thanh toán'],
  overdue: ['red', 'Quá hạn'],
  waiting: ['violet', 'Chờ giáo viên xác nhận'],
  paid: ['green', 'Đã thanh toán'],
  none: ['gray', 'Không phát sinh'],
}
export const FeeBadge = ({ status }: { status: FeeStatus }) => <Badge tone={FEE[status][0]}>{FEE[status][1]}</Badge>

export function RequestBadge({ r, role }: { r: ScheduleRequest; role: Role }) {
  if (r.status === 'accepted') return <Badge tone="green">Đã đồng ý</Badge>
  if (r.status === 'rejected') return <Badge tone="red">Bị từ chối</Badge>
  if (r.status === 'cancelled') return <Badge tone="gray">Đã hủy</Badge>
  if (r.turn === role) return <Badge tone="amber">Chờ bạn trả lời</Badge>
  return <Badge tone="violet">{role === 'teacher' ? 'Chờ phụ huynh' : 'Chờ giáo viên'}</Badge>
}

export const HOMEWORK_LABEL: Record<HomeworkType, string> = {
  homework: 'Bài tập', memorize: 'Học thuộc', review: 'Ôn tập',
}

/** Các dòng "số ca × đơn giá", tách riêng khi trong tháng có đổi giá. */
export const FeeLines = ({ p, fallbackPrice }: { p: Period; fallbackPrice: number }) => (
  <ul className="space-y-1">
    {(p.lines.length ? p.lines : [{ price: fallbackPrice, count: 0, amount: 0 }]).map((l) => (
      <li key={l.price} className="flex flex-wrap justify-between gap-x-3">
        <span>{l.count} ca × {fmtMoney(l.price)}</span>
        <span className="font-semibold">{fmtMoney(l.amount)}</span>
      </li>
    ))}
  </ul>
)
