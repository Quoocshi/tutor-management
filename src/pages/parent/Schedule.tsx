import { CalendarClock, CalendarPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useParent } from '../../data/hooks'
import { canCounter } from '../../domain/requests'
import { fmtDate, fmtDayFull, fmtMonth, fmtRange, fmtWeekly, monthOf } from '../../domain/time'
import type { Lesson } from '../../domain/types'
import { Button, Card, Empty, Section } from '../../ui/kit'
import { LessonBadge } from '../../ui/status'
import { MonthNav } from '../shared/MonthNav'
import { ChangeSheet, MakeupSheet } from '../shared/ProposeSheet'
import { RequestRow } from '../shared/RequestView'

const LessonItem = ({ l }: { l: Lesson }) => (
  <li className="py-3">
    <div className="flex items-center justify-between gap-2">
      <div><p className="font-semibold">{fmtDayFull(l.date)}</p><p>{fmtRange(l)}</p></div>
      <LessonBadge status={l.status} />
    </div>
    {l.offReason && <p className="mt-1 text-soft">Lý do nghỉ: {l.offReason}</p>}
    {l.note && <p className="mt-1 text-soft">Ghi chú: {l.note}</p>}
  </li>
)

export default function Schedule() {
  const v = useParent()
  const nav = useNavigate()
  const today = v.now.date
  const [month, setMonth] = useState(monthOf(today))
  const [sheet, setSheet] = useState<'change' | 'makeup' | null>(null)
  const fixed = v.lessons.filter((l) => l.kind === 'fixed' && monthOf(l.date) === month)
  const makeups = v.lessons.filter((l) => l.kind === 'makeup').reverse()
  // Bị giáo viên từ chối thì vẫn để ở trên cho phụ huynh đề xuất lại, đến khi có yêu cầu cùng loại mới hơn.
  const open = v.requests.filter((r, i) =>
    r.status === 'pending' ||
    (r.status === 'rejected' && canCounter(r, 'parent') && !v.requests.slice(0, i).some((x) => x.kind === r.kind)))
  const closed = v.requests.filter((r) => !open.includes(r))
  const months = v.lessons.map((l) => monthOf(l.date))
  const sent = (id: string) => nav(`/ph/yeu-cau/${id}`)

  return (
    <>
      <h1 className="text-2xl font-bold">Lịch học</h1>
      {open.length > 0 && <Section title="Yêu cầu đang xử lý">{open.map((r) => <RequestRow key={r.id} r={r} role="parent" />)}</Section>}

      <Section title="Lịch cố định">
        {v.slots.length ? (
          <Card className="space-y-2">
            {v.slots.map((s) => (
              <div key={s.id}>
                <p className="text-lg font-bold">{fmtWeekly(s)}</p>
                {s.from > today && <p className="text-soft">Áp dụng từ {fmtDate(s.from)}</p>}
                {s.to && <p className="text-soft">Đến hết {fmtDate(s.to)}</p>}
              </div>
            ))}
          </Card>
        ) : <Empty>Giáo viên chưa đặt lịch cố định.</Empty>}
        {v.slots.length > 0 && <Button variant="outline" full onClick={() => setSheet('change')}><CalendarClock /> Yêu cầu thay đổi lịch học</Button>}
        <MonthNav month={month} onChange={setMonth} min={months[0]} max={months[months.length - 1]} />
        {fixed.length ? <Card className="py-1"><ul className="divide-y divide-line">{fixed.map((l) => <LessonItem key={l.id} l={l} />)}</ul></Card>
          : <Empty>Không có buổi cố định nào trong tháng {fmtMonth(month)}.</Empty>}
      </Section>

      <Section title="Lịch học bù">
        <Button full onClick={() => setSheet('makeup')} disabled={!v.student.active}><CalendarPlus /> Đăng ký lịch học bù</Button>
        {makeups.length ? <Card className="py-1"><ul className="divide-y divide-line">{makeups.map((l) => <LessonItem key={l.id} l={l} />)}</ul></Card>
          : <Empty>Chưa có buổi học bù nào.</Empty>}
      </Section>

      {closed.length > 0 && <Section title="Yêu cầu đã xong">{closed.map((r) => <RequestRow key={r.id} r={r} role="parent" />)}</Section>}

      {sheet === 'makeup' && (
        <MakeupSheet
          students={[v.student]} lessons={v.lessons} requests={v.requests} avail={(c) => v.avail(c)} today={today}
          onClose={() => setSheet(null)} onSent={sent}
        />
      )}
      {sheet === 'change' && (
        <ChangeSheet
          studentId={v.student.id} slots={v.slots} today={today} availFor={(slotIds) => (c) => v.avail(c, { slotIds })}
          onClose={() => setSheet(null)} onSent={sent}
        />
      )}
    </>
  )
}
