import { CalendarDays } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { useParent } from '../../data/hooks'
import { focusPeriod } from '../../domain/fees'
import { fmtDate, fmtDayFull, fmtMoney, fmtMonth, fmtRange, vnNow } from '../../domain/time'
import { Badge, Button, Card, Empty, Lines, Row, Section } from '../../ui/kit'
import { FeeBadge } from '../../ui/status'
import { RequestRow } from '../shared/RequestView'

export default function Home() {
  const v = useParent()
  const nav = useNavigate()
  const { student, now } = v
  const nextLesson = v.lessons.find((l) => l.status === 'pending' && (l.date > now.date || (l.date === now.date && l.end > now.time)))
  const p = focusPeriod(v.periods)
  const mustPay = p.status === 'due' || p.status === 'overdue'
  const waiting = v.requests.filter((r) => r.status === 'pending' && r.turn === 'parent')
  const todo = v.homework.filter((h) => !h.done).length

  return (
    <>
      <div>
        <h1 className="text-2xl leading-snug font-bold">Xin chào phụ huynh của {student.name}</h1>
        <p className="mt-1 text-soft">{student.grade}, môn {student.subject}</p>
      </div>

      {waiting.length > 0 && (
        <Section title="Giáo viên đang chờ bạn trả lời">{waiting.map((r) => <RequestRow key={r.id} r={r} role="parent" />)}</Section>
      )}

      <Card className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold">Học phí {fmtMonth(p.month)}</h2>
          <FeeBadge status={p.status} />
        </div>
        <p className="text-3xl font-bold">{fmtMoney(p.total)}</p>
        <p>{p.count} ca đã dạy. Học phí hiện tại {fmtMoney(v.price)}/ca.</p>
        <Button variant="pay" full className="min-h-14 text-lg" onClick={() => nav(`/ph/thanh-toan/${p.month}`)}>THANH TOÁN HỌC PHÍ</Button>
        {!mustPay && p.status === 'not_due' && <p className="text-soft">Tháng này chưa kết thúc, số tiền trên là tạm tính.</p>}
      </Card>

      <Section title="Buổi học tới">
        {nextLesson ? (
          <Card className="flex items-center gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-brand-tint text-brand"><CalendarDays /></span>
            <div className="flex-1">
              <p className="font-bold">{fmtDayFull(nextLesson.date)}</p>
              <p>{fmtRange(nextLesson)}</p>
            </div>
            {nextLesson.kind === 'makeup' && <Badge tone="violet">Học bù</Badge>}
          </Card>
        ) : <Empty>Chưa có buổi học nào sắp tới.</Empty>}
        {student.next ? (
          <Card className="space-y-4">
            <div><h3 className="font-bold">Con sẽ học</h3><Lines text={student.next.content} /></div>
            {student.next.prepare && (
              <div className="rounded-xl bg-amber-50 px-4 py-3"><h3 className="font-bold">Cần chuẩn bị</h3><Lines text={student.next.prepare} /></div>
            )}
            {student.next.knowledge && <div><h3 className="font-bold">Kiến thức</h3><Lines text={student.next.knowledge} /></div>}
            {student.next.activities && <div><h3 className="font-bold">Hoạt động</h3><Lines text={student.next.activities} /></div>}
            <p className="text-sm text-soft">Giáo viên cập nhật {fmtDate(vnNow(new Date(student.next.updatedAt)).date)}</p>
          </Card>
        ) : <Empty>Giáo viên chưa cập nhật nội dung buổi tới.</Empty>}
      </Section>

      <Card>
        <Row label="Đang học">{student.currentLesson || 'Chưa cập nhật'}</Row>
        <Row label="Bài ở nhà chưa xong">{todo} bài</Row>
        <Link to="/ph/hoc-tap" className="mt-1 flex min-h-11 items-center font-semibold text-brand">Xem bài tập và tiến độ</Link>
      </Card>
    </>
  )
}
