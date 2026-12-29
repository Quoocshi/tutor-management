import { useState } from 'react'
import { mutate } from '../../data/store'
import { setStudentActive, updateStudent } from '../../domain/actions'
import { fmtDate } from '../../domain/time'
import type { Student } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Button, Card, ErrorText, Row, Section, Sheet } from '../../ui/kit'
import { StudentFields, useStudentForm } from './StudentForm'

function EditSheet({ s, onClose }: { s: Student; onClose: () => void }) {
  const { report } = useFeedback()
  const form = useStudentForm(s)
  const [error, setError] = useState('')
  const save = () => {
    const v = form.read()
    if (typeof v === 'string') return setError(v)
    const r = mutate((db, c) => updateStudent(db, c, s.id, v))
    if (!r.ok) return setError(r.error)
    report(r, 'Đã lưu hồ sơ.')
    onClose()
  }
  return (
    <Sheet title="Sửa hồ sơ" onClose={onClose} footer={<><ErrorText>{error}</ErrorText><Button full onClick={save}>Lưu hồ sơ</Button></>}>
      <StudentFields v={form.v} setV={(v) => { form.setV(v); setError('') }} />
    </Sheet>
  )
}

export function ProfileTab({ s }: { s: Student }) {
  const { report, confirm } = useFeedback()
  const [edit, setEdit] = useState(false)
  return (
    <>
      <Card className="text-center">
        <p className="text-soft">Mã xác minh gửi cho phụ huynh</p>
        <p className="text-3xl font-bold tracking-[0.2em]" data-testid="code">{s.code}</p>
      </Card>
      <Section title="Thông tin">
        <Card>
          <Row label="Họ và tên">{s.name}</Row>
          <Row label="Ngày sinh">{fmtDate(s.dob)}</Row>
          <Row label="Lớp">{s.grade}</Row>
          <Row label="Môn">{s.subject}</Row>
          <Row label="Phụ huynh">{s.parentName}</Row>
          <Row label="Điện thoại">{s.parentPhone}</Row>
        </Card>
        <Button full onClick={() => setEdit(true)}>Sửa hồ sơ và mã xác minh</Button>
        {s.active ? (
          <Button
            full variant="danger"
            onClick={async () => {
              if (await confirm({ title: 'Ngừng dạy học sinh này?', body: 'Lịch cố định, các buổi sắp tới và yêu cầu đang chờ sẽ bị bỏ. Lịch sử học và học phí vẫn được giữ.', yes: 'Ngừng dạy', danger: true }))
                report(mutate((d, c) => setStudentActive(d, c, s.id, false)), 'Đã ngừng dạy.')
            }}
          >
            Ngừng dạy
          </Button>
        ) : <Button full variant="outline" onClick={() => report(mutate((d, c) => setStudentActive(d, c, s.id, true)), 'Đã mở lại. Hãy đặt lịch cố định mới.')}>Dạy lại</Button>}
      </Section>
      {edit && <EditSheet s={s} onClose={() => setEdit(false)} />}
    </>
  )
}
