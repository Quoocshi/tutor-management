import { ChevronRight, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { slotIsLive } from '../../domain/schedule'
import { fmtWeekly } from '../../domain/time'
import { Badge, Button, Empty, TextField } from '../../ui/kit'

/** Tìm không phân biệt hoa thường và dấu tiếng Việt. */
const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/gi, 'd').toLowerCase()

export default function Students() {
  const { db, now } = useTeacher()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const list = db.students.filter((s) => plain(`${s.name} ${s.grade} ${s.subject}`).includes(plain(q.trim())))
  return (
    <>
      <h1 className="text-2xl font-bold">Học sinh</h1>
      <Button full onClick={() => nav('/gv/hoc-sinh/them')}><UserPlus /> Thêm học sinh</Button>
      <TextField label="Tìm theo tên, lớp hoặc môn" value={q} onChange={setQ} />
      {!list.length && <Empty>{db.students.length ? 'Không tìm thấy học sinh phù hợp.' : 'Chưa có học sinh nào.'}</Empty>}
      <ul className="space-y-3">
        {list.map((s) => (
          <li key={s.id}>
            <Link to={`/gv/hoc-sinh/${s.id}`} className="flex items-center gap-2 rounded-2xl border border-line bg-white p-4 active:bg-brand-tint">
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-lg">{s.name}</b><Badge tone={s.active ? 'green' : 'gray'}>{s.active ? 'Đang học' : 'Ngừng học'}</Badge></div>
                <p>{s.grade}, {s.subject}</p>
                <p className="text-soft">{db.slots.filter((x) => x.studentId === s.id && slotIsLive(x, now.date)).map(fmtWeekly).join('; ') || 'Chưa có lịch cố định'}</p>
              </div>
              <ChevronRight className="shrink-0 text-soft" />
            </Link>
          </li>
        ))}
      </ul>
    </>
  )
}
