import { NotebookPen } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { mutate } from '../../data/store'
import { setLessonNote, setLessonStatus } from '../../domain/actions'
import { isLocked } from '../../domain/fees'
import { fmtDayFull, fmtRange } from '../../domain/time'
import type { Lesson, LessonStatus } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Badge, Button, Card, cx, ErrorText, Sheet, TextArea, TextField } from '../../ui/kit'
import { LessonBadge } from '../../ui/status'

const STATUS: { value: LessonStatus; label: string; on: string }[] = [
  { value: 'done', label: 'Đã dạy', on: 'border-emerald-700 bg-emerald-700 text-white' },
  { value: 'pending', label: 'Chưa dạy', on: 'border-sky-700 bg-sky-700 text-white' },
  { value: 'off', label: 'Nghỉ', on: 'border-stone-600 bg-stone-600 text-white' },
]
const REASONS = ['Con bị ốm', 'Gia đình bận', 'Giáo viên bận', 'Nghỉ lễ']

/** Thẻ buổi dạy với nút đổi trạng thái một chạm. */
export function LessonCard({ l, showDate, showName }: { l: Lesson; showDate?: boolean; showName?: boolean }) {
  const { db, now } = useTeacher()
  const { report } = useFeedback()
  const [sheet, setSheet] = useState<'off' | 'note' | null>(null)
  const [text, setText] = useState('')
  const [error, setError] = useState('')
  const student = db.students.find((s) => s.id === l.studentId)
  const locked = isLocked(db, l.studentId, l.date)
  const future = l.date > now.date

  const open = (s: 'off' | 'note') => {
    setText((s === 'off' ? l.offReason : l.note) ?? '')
    setError('')
    setSheet(s)
  }
  const choose = (v: LessonStatus) => {
    if (v === 'off') return open('off')
    if (v !== l.status) report(mutate((d, c) => setLessonStatus(d, c, l.id, v)), v === 'done' ? 'Đã ghi nhận một ca đã dạy.' : 'Đã chuyển về Chưa dạy.')
  }
  const save = () => {
    const r = mutate((d, c) => (sheet === 'off' ? setLessonStatus(d, c, l.id, 'off', text) : setLessonNote(d, c, l.id, text)))
    if (!r.ok) return setError(r.error)
    report(r, sheet === 'off' ? 'Đã ghi nhận buổi nghỉ.' : 'Đã lưu ghi chú.')
    setSheet(null)
  }

  return (
    <Card className="space-y-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          {showName && <Link to={`/gv/hoc-sinh/${l.studentId}`} className="inline-flex min-h-11 items-center text-lg font-bold underline decoration-brand/30 underline-offset-4">{student?.name}</Link>}
          {showDate && <p className="font-semibold">{fmtDayFull(l.date)}</p>}
          <p>{fmtRange(l)}</p>
        </div>
        <div className="flex flex-wrap justify-end gap-1">
          {l.kind === 'makeup' && <Badge tone="violet">Học bù</Badge>}
          <LessonBadge status={l.status} />
        </div>
      </div>
      {l.offReason && <p className="text-soft">Lý do nghỉ: {l.offReason}</p>}
      {l.note && <p className="text-soft">Ghi chú: {l.note}</p>}
      {locked ? <p className="text-soft">Kỳ học phí đã thanh toán, trạng thái đã khóa.</p> : (
        <div className="flex gap-2" role="group" aria-label={`Trạng thái buổi ${fmtDayFull(l.date)}`}>
          {STATUS.filter((s) => !(future && s.value === 'done')).map((s) => (
            <button
              key={s.value} type="button" aria-pressed={l.status === s.value} onClick={() => choose(s.value)}
              className={cx('min-h-12 flex-1 rounded-xl border px-1 font-semibold', l.status === s.value ? s.on : 'border-stone-400 bg-white active:bg-stone-100')}
            >
              {s.label}
            </button>
          ))}
        </div>
      )}
      <button type="button" onClick={() => open('note')} className="flex min-h-11 items-center gap-2 font-semibold text-brand">
        <NotebookPen size={20} /> {l.note ? 'Sửa ghi chú' : 'Thêm ghi chú'}
      </button>
      {sheet && (
        <Sheet title={sheet === 'off' ? 'Buổi học nghỉ' : 'Ghi chú buổi học'} onClose={() => setSheet(null)} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu</Button></>}>
          <p>{student?.name}, {fmtDayFull(l.date)}</p>
          {sheet === 'off' ? (
            <>
              <div className="grid grid-cols-2 gap-2">
                {REASONS.map((r) => <Button key={r} variant={text === r ? 'primary' : 'outline'} aria-pressed={text === r} onClick={() => { setText(r); setError('') }}>{r}</Button>)}
              </div>
              <TextField label="Lý do nghỉ" value={text} onChange={(v) => { setText(v); setError('') }} hint="Buổi nghỉ không tính học phí. Phụ huynh sẽ nhận thông báo." />
            </>
          ) : <TextArea label="Ghi chú" value={text} onChange={setText} hint="Phụ huynh cũng xem được ghi chú này." />}
        </Sheet>
      )}
    </Card>
  )
}
