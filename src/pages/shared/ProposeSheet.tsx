import { useState } from 'react'
import { mutate, type Result } from '../../data/store'
import { counterRequest, requestChange, requestMakeup } from '../../domain/requests'
import { fmtDate, fmtDayFull, fmtWeekly, toMin } from '../../domain/time'
import type { FixedSlot, Lesson, ScheduleRequest } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Button, Empty, ErrorText, readDate, SelectField, Sheet, TextArea } from '../../ui/kit'
import { defaultFrom, OncePicker, WeeklyPicker, type AvailFn, type OnceValue, type WeeklyValue } from './SlotPicker'

const span = (l?: { start: string; end: string }) => (l ? toMin(l.end) - toMin(l.start) : undefined)

/** Các buổi nghỉ chưa có buổi bù và chưa có yêu cầu đang chờ. */
export const missedLessons = (lessons: Lesson[], requests: ScheduleRequest[]) =>
  lessons
    .filter((l) =>
      l.status === 'off' &&
      !lessons.some((m) => m.missedLessonId === l.id && m.status !== 'off') &&
      !requests.some((r) => r.status === 'pending' && r.missedLessonId === l.id))
    .sort((a, b) => (a.date > b.date ? -1 : 1))

/** Đăng ký / đề xuất học bù, dùng cho cả hai vai trò. */
export function MakeupSheet({ students, lessons, requests, avail, today, initial, missedId, onClose, onSent }: {
  students: { id: string; name: string }[]
  lessons: Lesson[]
  requests: ScheduleRequest[]
  avail: AvailFn
  today: string
  initial?: { date: string }
  missedId?: string
  onClose: () => void
  onSent?: (id: string) => void
}) {
  const { report } = useFeedback()
  const [studentId, setStudentId] = useState(students.length === 1 ? students[0].id : '')
  const options = missedLessons(lessons.filter((l) => l.studentId === studentId), requests)
  const [missed, setMissed] = useState(missedId ?? options[0]?.id ?? '')
  const [value, setValue] = useState<OnceValue | null>(null)
  const [note, setNote] = useState('')
  const [error, setError] = useState('')

  const send = () => {
    if (!studentId) return setError('Vui lòng chọn học sinh.')
    if (!value) return setError('Vui lòng chọn ngày và giờ học bù.')
    const r = mutate((db, c) => requestMakeup(db, c, studentId, { type: 'once', ...value }, missed || undefined, note))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã gửi đề xuất học bù.')
    onClose()
    onSent?.(r.value)
  }
  return (
    <Sheet
      title={students.length > 1 ? 'Đề xuất học bù' : 'Đăng ký lịch học bù'} onClose={onClose}
      footer={<><ErrorText>{error}</ErrorText><Button full onClick={send}>Gửi đề xuất</Button></>}
    >
      {students.length > 1 && (
        <SelectField
          label="Học sinh" value={studentId} options={[{ value: '', label: 'Chọn học sinh' }, ...students.map((s) => ({ value: s.id, label: s.name }))]}
          onChange={(id) => {
            setStudentId(id)
            setMissed(missedLessons(lessons.filter((l) => l.studentId === id), requests)[0]?.id ?? '')
            setError('')
          }}
        />
      )}
      {(students.length === 1 || studentId) && (
        <SelectField
          label="Bù cho buổi nghỉ" value={missed} onChange={setMissed}
          options={[...options.map((l) => ({ value: l.id, label: fmtDayFull(l.date) })), { value: '', label: 'Không gắn với buổi nghỉ nào' }]}
        />
      )}
      <OncePicker
        avail={avail} today={today} value={value} initialDate={initial?.date} initialDuration={span(options.find((o) => o.id === missed))}
        onChange={(v) => {
          setValue(v)
          setError('')
        }}
      />
      <TextArea label="Lời nhắn (không bắt buộc)" value={note} onChange={setNote} rows={2} />
    </Sheet>
  )
}

const readWeekly = (v: WeeklyValue) => {
  const from = readDate(v.from)
  if (!from) return 'Ngày áp dụng chưa đúng, cần dạng dd/mm/yyyy.'
  if (v.slots.some((s) => !s)) return `Vui lòng chọn đủ ${v.slots.length} ca mới.`
  return { type: 'weekly' as const, from, slots: v.slots.map((s) => s!) }
}

/** Phụ huynh yêu cầu thay đổi lịch cố định. */
export function ChangeSheet({ studentId, slots, availFor, today, onClose, onSent }: {
  studentId: string
  slots: FixedSlot[]
  availFor: (slotIds: string[]) => AvailFn
  today: string
  onClose: () => void
  onSent: (id: string) => void
}) {
  const { report } = useFeedback()
  const [ids, setIds] = useState<string[]>(slots.length === 1 ? [slots[0].id] : [])
  const [picking, setPicking] = useState(slots.length === 1)
  const [value, setValue] = useState<WeeklyValue>({ from: fmtDate(defaultFrom(today)), slots: slots.length === 1 ? [null] : [] })
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const olds = slots.filter((s) => ids.includes(s.id))

  const next = () => {
    if (!olds.length) return setError('Vui lòng chọn ít nhất một buổi muốn đổi.')
    setError('')
    setValue({ ...value, slots: olds.map(() => null) })
    setPicking(true)
  }
  const send = () => {
    const p = readWeekly(value)
    if (typeof p === 'string') return setError(p)
    const r = mutate((db, c) => requestChange(db, c, studentId, olds.map((o) => o.id), p, note))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã gửi yêu cầu. Lịch cũ giữ nguyên đến khi giáo viên đồng ý.')
    onClose()
    onSent(r.value)
  }
  return (
    <Sheet
      title="Yêu cầu thay đổi lịch học" onClose={onClose}
      footer={
        <>
          <ErrorText>{error}</ErrorText>
          {picking
            ? <div className="flex gap-2">
                {slots.length > 1 && <Button variant="outline" onClick={() => { setPicking(false); setError('') }}>Chọn lại buổi</Button>}
                <Button className="flex-1" onClick={send}>Xong</Button>
              </div>
            : <Button full onClick={next}>Tiếp tục</Button>}
        </>
      }
    >
      {!picking ? (
        <fieldset className="space-y-3">
          <legend className="mb-3 font-medium">Bạn muốn đổi buổi nào?</legend>
          {slots.map((s) => (
            <label key={s.id} className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-white px-4 font-semibold">
              <input
                type="checkbox" className="size-6 accent-brand" checked={ids.includes(s.id)}
                onChange={(e) => setIds(e.target.checked ? [...ids, s.id] : ids.filter((x) => x !== s.id))}
              />
              {fmtWeekly(s)}
            </label>
          ))}
        </fieldset>
      ) : (
        <>
          <WeeklyPicker
            avail={availFor(ids)} today={today} olds={olds} value={value}
            onChange={(v) => {
              setValue(v)
              setError('')
            }}
          />
          <TextArea label="Lý do (không bắt buộc)" value={note} onChange={setNote} rows={2} />
        </>
      )}
    </Sheet>
  )
}

/** Đề xuất giờ khác cho một yêu cầu có sẵn. */
export function CounterSheet({ request, avail, today, onClose }: {
  request: ScheduleRequest
  avail: AvailFn
  today: string
  onClose: () => void
}) {
  const { report } = useFeedback()
  const p = request.proposal
  const [once, setOnce] = useState<OnceValue | null>(null)
  const [weekly, setWeekly] = useState<WeeklyValue>({
    from: fmtDate(p.type === 'weekly' && p.from > today ? p.from : defaultFrom(today)), slots: request.oldSlots.map(() => null),
  })
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const send = () => {
    let r: Result<void>
    if (request.kind === 'makeup') {
      if (!once) return setError('Vui lòng chọn ngày và giờ.')
      r = mutate((db, c) => counterRequest(db, c, request.id, { type: 'once', ...once }, note))
    } else {
      const v = readWeekly(weekly)
      if (typeof v === 'string') return setError(v)
      r = mutate((db, c) => counterRequest(db, c, request.id, v, note))
    }
    if (!r.ok) return setError(r.error)
    report(r, 'Đã gửi đề xuất giờ khác.')
    onClose()
  }
  return (
    <Sheet title="Đề xuất giờ khác" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={send}>Gửi đề xuất</Button></>}>
      {request.kind === 'makeup' && p.type === 'once' ? (
        <OncePicker
          avail={avail} today={today} value={once} initialDate={p.date >= today ? p.date : undefined} initialDuration={span(p)}
          onChange={(v) => { setOnce(v); setError('') }}
        />
      ) : request.oldSlots.length ? (
        <WeeklyPicker avail={avail} today={today} olds={request.oldSlots} value={weekly} onChange={(v) => { setWeekly(v); setError('') }} />
      ) : <Empty>Không còn lịch cũ để đổi.</Empty>}
      <TextArea label="Lời nhắn (không bắt buộc)" value={note} onChange={setNote} rows={2} />
    </Sheet>
  )
}
