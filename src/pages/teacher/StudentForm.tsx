import { useState } from 'react'
import type { StudentInput } from '../../domain/actions'
import type { Student } from '../../domain/types'
import { Button, DateField, readDate, showDate, TextField } from '../../ui/kit'

export const randomCode = () => String(Math.floor(100000 + Math.random() * 900000))

const OPTIONAL_BLANK = { name: '', dob: '', grade: '', subject: '', parentName: '', parentPhone: '' }

/** State dùng chung cho thêm mới và sửa hồ sơ. */
export function useStudentForm(s?: Student) {
  const [v, setV] = useState<StudentInput>(() =>
    s ? { name: s.name, dob: showDate(s.dob), grade: s.grade, subject: s.subject, parentName: s.parentName, parentPhone: s.parentPhone, code: s.code }
      : { ...OPTIONAL_BLANK, code: randomCode() })
  /** Trả về dữ liệu đã đổi ngày sang ISO, hoặc thông báo lỗi. */
  const read = (): StudentInput | string => {
    const dob = readDate(v.dob)
    if (dob === null) return 'Ngày sinh chưa đúng, cần dạng dd/mm/yyyy.'
    return { ...v, dob }
  }
  return { v, setV, read }
}

export function StudentFields({ v, setV }: { v: StudentInput; setV: (v: StudentInput) => void }) {
  const f = (k: keyof StudentInput) => ({ value: v[k], onChange: (x: string) => setV({ ...v, [k]: x }) })
  return (
    <>
      <TextField label="Họ và tên học sinh" {...f('name')} />
      <DateField label="Ngày sinh" {...f('dob')} />
      <div className="grid grid-cols-2 gap-3">
        <TextField label="Lớp" placeholder="Lớp 8" {...f('grade')} />
        <TextField label="Môn học" placeholder="Toán" {...f('subject')} />
      </div>
      <TextField label="Tên phụ huynh" {...f('parentName')} />
      <TextField label="Số điện thoại phụ huynh" inputMode="tel" {...f('parentPhone')} />
      <div className="flex items-end gap-2">
        <div className="flex-1">
          <TextField label="Mã xác minh 6 số" inputMode="numeric" maxLength={6} value={v.code} onChange={(x) => setV({ ...v, code: x.replace(/\D/g, '') })} />
        </div>
        <Button variant="outline" onClick={() => setV({ ...v, code: randomCode() })}>Tạo mã mới</Button>
      </div>
    </>
  )
}
