import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useTeacher } from '../../data/hooks'
import { mutate } from '../../data/store'
import { finishCurrentLesson, removeDoneLesson, removeHomework, saveHomework, setNextLesson, setProgress, toggleHomework } from '../../domain/actions'
import { fmtDate } from '../../domain/time'
import type { Homework, HomeworkType, Student } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Badge, Button, Card, DateField, Empty, ErrorText, Lines, readDate, Row, Section, Segmented, SelectField, Sheet, showDate, TextArea, TextField } from '../../ui/kit'
import { HOMEWORK_LABEL } from '../../ui/status'

const SEMESTERS = ['Học kỳ I', 'Học kỳ II', 'Học hè']

function NextSheet({ s, onClose }: { s: Student; onClose: () => void }) {
  const { report } = useFeedback()
  const [v, setV] = useState({ content: s.next?.content ?? '', knowledge: s.next?.knowledge ?? '', activities: s.next?.activities ?? '', prepare: s.next?.prepare ?? '' })
  const [error, setError] = useState('')
  const f = (k: keyof typeof v) => ({ value: v[k], onChange: (x: string) => { setV({ ...v, [k]: x }); setError('') } })
  const save = () => {
    const r = mutate((db, c) => setNextLesson(db, c, s.id, v))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã cập nhật nội dung buổi tới.')
    onClose()
  }
  return (
    <Sheet title="Nội dung buổi tới" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu nội dung</Button></>}>
      <TextField label="Nội dung bài học" {...f('content')} />
      <TextArea label="Đồ dùng cần chuẩn bị" hint="Mỗi dòng một món." {...f('prepare')} />
      <TextArea label="Kiến thức cần học" hint="Mỗi dòng một ý." {...f('knowledge')} />
      <TextArea label="Hoạt động, bài tập dự kiến" {...f('activities')} />
    </Sheet>
  )
}

function ProgressSheet({ s, onClose }: { s: Student; onClose: () => void }) {
  const { report } = useFeedback()
  const [semester, setSemester] = useState(s.semester)
  const [program, setProgram] = useState(s.program)
  const [currentLesson, setCurrent] = useState(s.currentLesson)
  const [error, setError] = useState('')
  const save = () => {
    const r = mutate((db, c) => setProgress(db, c, s.id, { semester, program, currentLesson }))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã cập nhật tiến độ.')
    onClose()
  }
  return (
    <Sheet title="Cập nhật tiến độ" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu tiến độ</Button></>}>
      <SelectField label="Học kỳ" value={semester} onChange={setSemester} options={SEMESTERS.map((x) => ({ value: x, label: x }))} />
      <TextField label="Chương trình" placeholder="Toán 8" value={program} onChange={setProgram} />
      <TextField label="Bài đang học" value={currentLesson} onChange={(x) => { setCurrent(x); setError('') }} />
    </Sheet>
  )
}

function HomeworkSheet({ studentId, h, onClose }: { studentId: string; h?: Homework; onClose: () => void }) {
  const { report } = useFeedback()
  const [type, setType] = useState<HomeworkType>(h?.type ?? 'homework')
  const [title, setTitle] = useState(h?.title ?? '')
  const [detail, setDetail] = useState(h?.detail ?? '')
  const [due, setDue] = useState(showDate(h?.due))
  const [error, setError] = useState('')
  const save = () => {
    const d = readDate(due)
    if (d === null) return setError('Hạn hoàn thành chưa đúng, cần dạng dd/mm/yyyy.')
    const r = mutate((db, c) => saveHomework(db, c, studentId, { type, title, detail, due: d || undefined }, h?.id))
    if (!r.ok) return setError(r.error)
    report(r, h ? 'Đã sửa bài.' : 'Đã giao bài.')
    onClose()
  }
  return (
    <Sheet title={h ? 'Sửa bài' : 'Giao bài mới'} onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>{h ? 'Lưu' : 'Giao bài'}</Button></>}>
      <Segmented label="Loại" value={type} onChange={setType} options={(Object.keys(HOMEWORK_LABEL) as HomeworkType[]).map((k) => ({ value: k, label: HOMEWORK_LABEL[k] }))} />
      <TextField label="Tên bài" value={title} onChange={(x) => { setTitle(x); setError('') }} />
      <TextArea label="Yêu cầu cụ thể" value={detail} onChange={setDetail} />
      <DateField label="Hạn hoàn thành (không bắt buộc)" value={due} onChange={(x) => { setDue(x); setError('') }} />
    </Sheet>
  )
}

export function StudyTab({ s }: { s: Student }) {
  const { db } = useTeacher()
  const { report, confirm } = useFeedback()
  const [sheet, setSheet] = useState<'next' | 'progress' | { h?: Homework } | null>(null)
  const list = db.homework.filter((h) => h.studentId === s.id)
  return (
    <>
      <Section title="Nội dung buổi tới">
        {s.next ? (
          <Card className="space-y-3">
            <p className="text-lg font-bold">{s.next.content}</p>
            {s.next.prepare && <div><p className="text-soft">Cần chuẩn bị</p><Lines text={s.next.prepare} /></div>}
            {s.next.knowledge && <div><p className="text-soft">Kiến thức</p><Lines text={s.next.knowledge} /></div>}
            {s.next.activities && <div><p className="text-soft">Hoạt động</p><Lines text={s.next.activities} /></div>}
          </Card>
        ) : <Empty>Chưa có nội dung cho buổi tới.</Empty>}
        <Button full variant="outline" onClick={() => setSheet('next')}>Cập nhật nội dung buổi tới</Button>
      </Section>

      <Section title="Tiến độ">
        <Card className="space-y-2">
          <div>
            <Row label="Học kỳ">{s.semester}</Row>
            <Row label="Chương trình">{s.program || 'Chưa nhập'}</Row>
            <Row label="Bài đang học">{s.currentLesson || 'Chưa nhập'}</Row>
          </div>
          <div className="flex gap-2">
            <Button className="flex-1" variant="outline" onClick={() => setSheet('progress')}>Cập nhật</Button>
            {s.currentLesson && <Button className="flex-1" onClick={() => report(mutate((d, c) => finishCurrentLesson(d, c, s.id)), 'Đã chuyển sang bài đã học xong.')}>Đã học xong</Button>}
          </div>
        </Card>
        {s.doneLessons.length > 0 && (
          <Card className="py-2">
            <p className="pt-2 font-bold">Bài đã học xong</p>
            <ul className="divide-y divide-line">
              {s.doneLessons.map((d) => (
                <li key={d.id} className="flex items-center gap-2 py-1">
                  <span className="flex-1">{d.title}</span>
                  <button
                    type="button" aria-label={`Xóa ${d.title}`} className="grid size-11 shrink-0 place-items-center rounded-full text-red-700 active:bg-red-50"
                    onClick={async () => {
                      if (await confirm({ title: 'Xóa bài đã học?', body: d.title, yes: 'Xóa', danger: true })) report(mutate((x, c) => removeDoneLesson(x, c, s.id, d.id)), 'Đã xóa.')
                    }}
                  >
                    <Trash2 size={20} />
                  </button>
                </li>
              ))}
            </ul>
          </Card>
        )}
      </Section>

      <Section title="Bài tập, học thuộc, ôn tập">
        <Button full onClick={() => setSheet({})}><Plus /> Giao bài mới</Button>
        {!list.length && <Empty>Chưa giao bài nào.</Empty>}
        {list.map((h) => (
          <Card key={h.id} className="space-y-2">
            <div className="flex flex-wrap gap-2"><Badge tone="blue">{HOMEWORK_LABEL[h.type]}</Badge><Badge tone={h.done ? 'green' : 'amber'}>{h.done ? 'Đã xong' : 'Chưa xong'}</Badge></div>
            <p className="font-bold">{h.title}</p>
            {h.detail && <p>{h.detail}</p>}
            {h.due && <p className="text-soft">Hạn: {fmtDate(h.due)}</p>}
            <div className="flex gap-2">
              <Button variant="soft" className="flex-1 px-2" onClick={() => report(mutate((d, c) => toggleHomework(d, c, h.id)), 'Đã cập nhật.')}>{h.done ? 'Chưa xong' : 'Đã xong'}</Button>
              <Button variant="outline" onClick={() => setSheet({ h })}>Sửa</Button>
              <Button
                variant="danger"
                onClick={async () => {
                  if (await confirm({ title: 'Xóa bài này?', body: h.title, yes: 'Xóa', danger: true })) report(mutate((d, c) => removeHomework(d, c, h.id)), 'Đã xóa bài.')
                }}
              >
                Xóa
              </Button>
            </div>
          </Card>
        ))}
      </Section>
      {sheet === 'next' && <NextSheet s={s} onClose={() => setSheet(null)} />}
      {sheet === 'progress' && <ProgressSheet s={s} onClose={() => setSheet(null)} />}
      {sheet && typeof sheet === 'object' && <HomeworkSheet studentId={s.id} h={sheet.h} onClose={() => setSheet(null)} />}
    </>
  )
}
