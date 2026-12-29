import { CalendarPlus, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { getPeriod, priceAt } from '../../domain/fees'
import { availability } from '../../domain/schedule'
import { fmtDayFull, fmtMonth } from '../../domain/time'
import { Button, Empty, Section } from '../../ui/kit'
import { MakeupSheet } from '../shared/ProposeSheet'
import { RequestRow } from '../shared/RequestView'
import { LessonCard } from './LessonCard'
import { PeriodCard } from './ReceiptSheet'

export default function Overview() {
  const { db, now } = useTeacher()
  const nav = useNavigate()
  const [propose, setPropose] = useState(false)
  const byTime = (a: { date: string; start: string }, b: { date: string; start: string }) => (a.date + a.start < b.date + b.start ? -1 : 1)
  const today = db.lessons.filter((l) => l.date === now.date).sort(byTime)
  const late = db.lessons.filter((l) => l.date < now.date && l.status === 'pending').sort(byTime)
  const requests = db.requests.filter((r) => r.status === 'pending')
  const mine = requests.filter((r) => r.turn === 'teacher')
  const theirs = requests.filter((r) => r.turn === 'parent')
  const claims = db.payments.filter((p) => p.status === 'claimed').map((p) => getPeriod(db, p.studentId, p.month, now.date))
  const nameOf = (id: string) => db.students.find((s) => s.id === id)?.name ?? ''

  return (
    <>
      <div>
        <h1 className="text-2xl font-bold">Hôm nay</h1>
        <p className="text-soft">{fmtDayFull(now.date)}</p>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button variant="outline" className="px-2" onClick={() => nav('/gv/hoc-sinh/them')}><UserPlus size={20} /> Thêm học sinh</Button>
        <Button variant="outline" className="px-2" onClick={() => setPropose(true)}><CalendarPlus size={20} /> Đề xuất bù</Button>
      </div>
      <Section title={`Buổi dạy hôm nay (${today.length})`}>
        {today.length ? today.map((l) => <LessonCard key={l.id} l={l} showName />) : <Empty>Hôm nay không có buổi dạy nào.</Empty>}
      </Section>
      {late.length > 0 && (
        <Section title={`Buổi trước chưa cập nhật (${late.length})`}>{late.map((l) => <LessonCard key={l.id} l={l} showName showDate />)}</Section>
      )}
      <Section title={`Yêu cầu chờ xử lý (${mine.length})`}>
        {mine.length ? mine.map((r) => <RequestRow key={r.id} r={r} role="teacher" name={nameOf(r.studentId)} />) : <Empty>Không có yêu cầu nào cần trả lời.</Empty>}
      </Section>
      <Section title={`Tiền chờ xác nhận (${claims.length})`}>
        {claims.length
          ? claims.map((p) => <PeriodCard key={p.studentId + p.month} p={p} title={`${nameOf(p.studentId)}, kỳ ${fmtMonth(p.month)}`} price={priceAt(db.rates, p.studentId, now.date)} />)
          : <Empty>Không có khoản nào chờ xác nhận.</Empty>}
      </Section>
      {theirs.length > 0 && (
        <Section title="Đang chờ phụ huynh trả lời">{theirs.map((r) => <RequestRow key={r.id} r={r} role="teacher" name={nameOf(r.studentId)} />)}</Section>
      )}
      {propose && (
        <MakeupSheet
          students={db.students.filter((s) => s.active)} lessons={db.lessons} requests={db.requests} today={now.date}
          avail={(c) => availability(db, c, now)} onClose={() => setPropose(false)}
        />
      )}
    </>
  )
}
