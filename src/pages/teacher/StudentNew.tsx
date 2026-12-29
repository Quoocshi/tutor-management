import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { mutate } from '../../data/store'
import { addStudent } from '../../domain/actions'
import { useFeedback } from '../../ui/feedback'
import { BackBar, Button, ErrorText, MoneyField, readMoney } from '../../ui/kit'
import { StudentFields, useStudentForm } from './StudentForm'

export default function StudentNew() {
  const nav = useNavigate()
  const { report } = useFeedback()
  const form = useStudentForm()
  const [price, setPrice] = useState('')
  const [error, setError] = useState('')
  return (
    <>
      <BackBar title="Thêm học sinh" to="/gv/hoc-sinh" />
      <form
        noValidate className="space-y-4" onChange={() => setError('')}
        onSubmit={(e) => {
          e.preventDefault()
          const v = form.read()
          if (typeof v === 'string') return setError(v)
          if (!price && v.name && v.dob && v.grade && v.subject && v.parentName && v.parentPhone) return setError('Vui lòng nhập học phí mỗi ca.')
          const r = mutate((db, c) => addStudent(db, c, v, readMoney(price)))
          if (!r.ok) return setError(r.error)
          report(r, 'Đã thêm học sinh. Hãy đặt lịch cố định.')
          nav(`/gv/hoc-sinh/${r.value}`, { replace: true })
        }}
      >
        <StudentFields v={form.v} setV={form.setV} />
        <MoneyField label="Học phí mỗi ca (₫)" placeholder="200.000" value={price} onChange={setPrice} />
        <ErrorText>{error}</ErrorText>
        <Button type="submit" full>Lưu học sinh</Button>
      </form>
    </>
  )
}
