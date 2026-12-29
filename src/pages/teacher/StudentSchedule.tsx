import { CalendarPlus, Plus } from 'lucide-react'
import { useState } from 'react'
import { useTeacher } from '../../data/hooks'
import { mutate } from '../../data/store'
import { addSlot, removeSlot, updateSlot } from '../../domain/actions'
import { availability, slotIsLive } from '../../domain/schedule'
import { addDays, fmtDate, fmtMonth, fmtWeekly, monthOf, WEEKDAYS } from '../../domain/time'
import type { FixedSlot, Student } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Button, Card, DateField, Empty, ErrorText, readDate, Section, SelectField, Sheet, showDate, TimeField } from '../../ui/kit'
import { MonthNav } from '../shared/MonthNav'
import { MakeupSheet } from '../shared/ProposeSheet'
import { RequestRow } from '../shared/RequestView'
import { LessonCard } from './LessonCard'

function SlotSheet({ studentId, slot, today, onClose }: { studentId: string; slot?: FixedSlot; today: string; onClose: () => void }) {
  const { report } = useFeedback()
  const [weekday, setWeekday] = useState(String(slot?.weekday ?? 1))
  const [start, setStart] = useState(slot?.start ?? '18:00')
  const [end, setEnd] = useState(slot?.end ?? '19:30')
  const [from, setFrom] = useState(fmtDate(slot ? (slot.from > today ? slot.from : addDays(today, 1)) : today))
  const [to, setTo] = useState(showDate(slot?.to))
  const [error, setError] = useState('')
  const save = () => {
    const f = readDate(from)
    const t = readDate(to)
    if (!f) return setError('Ngày áp dụng chưa đúng, cần dạng dd/mm/yyyy.')
    if (t === null) return setError('Ngày kết thúc chưa đúng, cần dạng dd/mm/yyyy.')
    const input = { weekday: Number(weekday), start, end, from: f, to: t || undefined }
    const r = mutate((db, c) => (slot ? updateSlot(db, c, slot.id, input) : addSlot(db, c, studentId, input)))
    if (!r.ok) return setError(r.error)
    report(r, slot ? 'Đã đổi lịch cố định.' : 'Đã thêm lịch cố định.')
    onClose()
  }
  return (
    <Sheet title={slot ? 'Sửa lịch cố định' : 'Thêm lịch cố định'} onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu lịch</Button></>}>
      <div className="space-y-4" onChange={() => setError('')}>
        <SelectField label="Thứ" value={weekday} onChange={setWeekday} options={WEEKDAYS.slice(1).map((w, i) => ({ value: String(i + 1), label: w }))} />
        <div className="grid grid-cols-2 gap-3">
          <TimeField label="Bắt đầu" value={start} onChange={setStart} />
          <TimeField label="Kết thúc" value={end} onChange={setEnd} />
        </div>
        <DateField label="Áp dụng từ ngày" value={from} onChange={setFrom} hint={slot ? 'Chỉ đổi các buổi chưa dạy từ ngày này trở đi.' : undefined} />
        <DateField label="Đến hết ngày (không bắt buộc)" value={to} onChange={setTo} hint="Để trống nếu dạy lâu dài." />
      </div>
    </Sheet>
  )
}

export function ScheduleTab({ s }: { s: Student }) {
  const { db, now } = useTeacher()
  const { confirm, report } = useFeedback()
  const [sheet, setSheet] = useState<{ slot?: FixedSlot } | 'makeup' | null>(null)
  const [month, setMonth] = useState(monthOf(now.date))
  const slots = db.slots.filter((x) => x.studentId === s.id && slotIsLive(x, now.date)).sort((a, b) => a.weekday - b.weekday)
  const own = db.lessons.filter((l) => l.studentId === s.id).sort((a, b) => (a.date + a.start < b.date + b.start ? -1 : 1))
  const lessons = own.filter((l) => monthOf(l.date) === month)
  const requests = db.requests.filter((r) => r.studentId === s.id)
  return (
    <>
      <Section title="Lịch cố định">
        {slots.length ? slots.map((x) => (
          <Card key={x.id} className="space-y-3">
            <div>
              <p className="text-lg font-bold">{fmtWeekly(x)}</p>
              {x.from > now.date && <p className="text-soft">Áp dụng từ {fmtDate(x.from)}</p>}
              {x.to && <p className="text-soft">Đến hết {fmtDate(x.to)}</p>}
            </div>
            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => setSheet({ slot: x })}>Sửa</Button>
              <Button
                variant="danger" className="flex-1"
                onClick={async () => {
                  if (await confirm({ title: 'Xóa lịch cố định?', body: `${fmtWeekly(x)}. Các buổi chưa dạy sắp tới sẽ bị bỏ, các buổi đã qua giữ nguyên.`, yes: 'Xóa', danger: true }))
                    report(mutate((d, c) => removeSlot(d, c, x.id)), 'Đã xóa lịch cố định.')
                }}
              >
                Xóa
              </Button>
            </div>
          </Card>
        )) : <Empty>Chưa có lịch cố định.</Empty>}
        {s.active && <Button full onClick={() => setSheet({})}><Plus /> Thêm lịch cố định</Button>}
        {s.active && <Button full variant="outline" onClick={() => setSheet('makeup')}><CalendarPlus /> Đề xuất học bù</Button>}
      </Section>
      {requests.length > 0 && <Section title="Yêu cầu">{requests.map((r) => <RequestRow key={r.id} r={r} role="teacher" />)}</Section>}
      <Section title="Các buổi học">
        <MonthNav month={month} onChange={setMonth} />
        {lessons.length ? lessons.map((l) => <LessonCard key={l.id} l={l} showDate />) : <Empty>Không có buổi học nào trong tháng {fmtMonth(month)}.</Empty>}
      </Section>
      {sheet === 'makeup' && (
        <MakeupSheet students={[s]} lessons={own} requests={db.requests} today={now.date} avail={(c) => availability(db, c, now)} onClose={() => setSheet(null)} />
      )}
      {sheet && sheet !== 'makeup' && <SlotSheet studentId={s.id} slot={sheet.slot} today={now.date} onClose={() => setSheet(null)} />}
    </>
  )
}
