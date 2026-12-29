import { CalendarPlus, ChevronLeft, ChevronRight } from 'lucide-react'
import { useState } from 'react'
import { useTeacher } from '../../data/hooks'
import { availability, dayItems } from '../../domain/schedule'
import { addDays, addMonths, fmtDate, fmtDayFull, lastDayOf, mondayOf, monthOf, WEEKDAYS_SHORT } from '../../domain/time'
import { Button, cx, Section, Segmented } from '../../ui/kit'
import { MonthNav } from '../shared/MonthNav'
import { MakeupSheet } from '../shared/ProposeSheet'
import { RequestRow } from '../shared/RequestView'
import { DayAgenda } from './DayAgenda'
import { LessonCard } from './LessonCard'

type Mode = 'day' | 'week' | 'month'

const Legend = () => (
  <ul className="flex flex-wrap gap-x-4 gap-y-1">
    {[['border border-emerald-600 bg-white', 'Trống'], ['bg-brand', 'Đã có lịch'], ['bg-amber-400', 'Chờ xác nhận']].map(([c, t]) => (
      <li key={t} className="flex items-center gap-2"><span aria-hidden className={cx('size-4 rounded', c)} />{t}</li>
    ))}
  </ul>
)

function MonthGrid({ month, today, onPick }: { month: string; today: string; onPick: (d: string) => void }) {
  const { db } = useTeacher()
  const first = mondayOf(`${month}-01`)
  const days: string[] = []
  for (let d = first; d <= lastDayOf(month) || days.length % 7; d = addDays(d, 1)) days.push(d)
  return (
    <div className="grid grid-cols-7 gap-1">
      {WEEKDAYS_SHORT.slice(1).map((w) => <span key={w} className="text-center text-sm font-semibold text-soft">{w}</span>)}
      {days.map((d) => {
        const items = dayItems(db, d)
        const held = items.filter((i) => i.type === 'held').length
        const busy = items.filter((i) => i.type !== 'held' && db.lessons.find((l) => l.id === i.lessonId)?.status !== 'off').length
        return (
          <button
            key={d} type="button" onClick={() => onPick(d)} aria-label={`${fmtDayFull(d)}: ${busy} ca, ${held} chờ xác nhận`}
            className={cx('flex min-h-18 flex-col items-center gap-0.5 rounded-lg border bg-white pt-1 active:bg-brand-tint', d === today ? 'border-2 border-brand' : 'border-line', monthOf(d) !== month && 'opacity-45')}
          >
            <span className="font-semibold">{Number(d.slice(8))}</span>
            {busy > 0 && <span className="rounded bg-brand px-1 text-xs font-semibold text-white">{busy} ca</span>}
            {held > 0 && <span className="rounded bg-amber-300 px-1 text-xs font-semibold">{held} chờ</span>}
          </button>
        )
      })}
    </div>
  )
}

export default function Calendar() {
  const { db, now } = useTeacher()
  const [mode, setMode] = useState<Mode>('week')
  const [date, setDate] = useState(now.date)
  const [propose, setPropose] = useState<string | null>(null)
  const requests = db.requests.filter((r) => r.status === 'pending' && r.turn === 'teacher')
  const monday = mondayOf(date)
  const step = mode === 'day' ? 1 : 7
  const nav = 'grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white'
  const free = (d: string) => (d >= now.date ? () => setPropose(d) : undefined)
  const lessons = db.lessons.filter((l) => l.date === date).sort((a, b) => (a.start < b.start ? -1 : 1))

  return (
    <>
      <h1 className="text-2xl font-bold">Lịch dạy</h1>
      {requests.length > 0 && (
        <Section title={`Yêu cầu chờ duyệt (${requests.length})`}>
          {requests.map((r) => <RequestRow key={r.id} r={r} role="teacher" name={db.students.find((s) => s.id === r.studentId)?.name} />)}
        </Section>
      )}
      <Button full onClick={() => setPropose(date >= now.date ? date : now.date)}><CalendarPlus /> Đề xuất học bù</Button>
      <Segmented label="Kiểu xem" value={mode} onChange={setMode} options={[{ value: 'day', label: 'Ngày' }, { value: 'week', label: 'Tuần' }, { value: 'month', label: 'Tháng' }]} />
      {mode === 'month' ? (
        <MonthNav month={monthOf(date)} onChange={(m) => setDate(m === monthOf(now.date) ? now.date : `${m}-01`)} min={addMonths(monthOf(now.date), -12)} max={addMonths(monthOf(now.date), 12)} />
      ) : (
        <div className="flex items-center justify-between gap-2">
          <button type="button" aria-label="Lùi" className={nav} onClick={() => setDate(addDays(date, -step))}><ChevronLeft /></button>
          <p className="text-center font-bold" aria-live="polite">{mode === 'day' ? fmtDayFull(date) : `${fmtDate(monday)} - ${fmtDate(addDays(monday, 6))}`}</p>
          <button type="button" aria-label="Tiến" className={nav} onClick={() => setDate(addDays(date, step))}><ChevronRight /></button>
        </div>
      )}
      {(mode === 'month' ? monthOf(date) !== monthOf(now.date) : mode === 'week' ? monday !== mondayOf(now.date) : date !== now.date) && (
        <Button variant="soft" full onClick={() => setDate(now.date)}>Về hôm nay</Button>
      )}
      <Legend />
      {mode === 'month' && <MonthGrid month={monthOf(date)} today={now.date} onPick={(d) => { setDate(d); setMode('day') }} />}
      {mode === 'week' && Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map((d) => (
        <section key={d} className={cx('space-y-2 rounded-2xl border bg-white p-3', d === now.date ? 'border-2 border-brand' : 'border-line')}>
          <button type="button" onClick={() => { setDate(d); setMode('day') }} className="flex min-h-11 w-full items-center text-left text-lg font-bold">
            {fmtDayFull(d)}{d === now.date && ' (hôm nay)'}
          </button>
          <DayAgenda date={d} onFree={free(d)} />
        </section>
      ))}
      {mode === 'day' && (
        <>
          <DayAgenda date={date} onFree={free(date)} />
          {lessons.length > 0 && <Section title="Cập nhật buổi dạy">{lessons.map((l) => <LessonCard key={l.id} l={l} showName />)}</Section>}
        </>
      )}
      {propose && (
        <MakeupSheet
          students={db.students.filter((s) => s.active)} lessons={db.lessons} requests={db.requests} today={now.date} initial={{ date: propose }}
          avail={(c) => availability(db, c, now)} onClose={() => setPropose(null)}
        />
      )}
    </>
  )
}
