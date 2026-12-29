import { useParams } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { availability } from '../../domain/schedule'
import { fmtDayFull, maxDate, nextWeekdayOnOrAfter } from '../../domain/time'
import { BackBar, Empty, Section } from '../../ui/kit'
import { RequestView } from '../shared/RequestView'
import { DayAgenda } from './DayAgenda'

export default function Request() {
  const { id } = useParams()
  const { db, now } = useTeacher()
  const r = db.requests.find((x) => x.id === id)
  if (!r) return <><BackBar title="Yêu cầu" to="/gv" /><Empty>Không tìm thấy yêu cầu này.</Empty></>
  const p = r.proposal
  const dates = p.type === 'once' ? [p.date] : [...new Set(p.slots.map((s) => nextWeekdayOnOrAfter(maxDate(p.from, now.date), s.weekday)))].sort()
  const ignore = { requestId: r.id, slotIds: r.oldSlots.map((o) => o.id) }
  return (
    <RequestView
      key={r.id} r={r} role="teacher" name={db.students.find((s) => s.id === r.studentId)?.name} today={now.date} back="/gv"
      missed={db.lessons.find((l) => l.id === r.missedLessonId)} avail={(c) => availability(db, c, now, ignore)}
    >
      {r.status === 'pending' && dates.map((d) => (
        <Section key={d} title={`Lịch dạy ${fmtDayFull(d)}`}><DayAgenda date={d} highlight={r.id} /></Section>
      ))}
    </RequestView>
  )
}
