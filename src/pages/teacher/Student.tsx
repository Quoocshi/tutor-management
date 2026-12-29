import { useParams, useSearchParams } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { BackBar, Badge, Empty, Segmented } from '../../ui/kit'
import { ProfileTab } from './StudentProfile'
import { RatesTab } from './StudentRates'
import { ScheduleTab } from './StudentSchedule'
import { StudyTab } from './StudentStudy'

const TABS = [
  { value: 'lich', label: 'Lịch học' },
  { value: 'hoc-tap', label: 'Học tập' },
  { value: 'hoc-phi', label: 'Học phí' },
  { value: 'ho-so', label: 'Hồ sơ' },
]

export default function StudentPage() {
  const { id } = useParams()
  const { db } = useTeacher()
  const [params, setParams] = useSearchParams()
  const s = db.students.find((x) => x.id === id)
  if (!s) return <><BackBar title="Học sinh" to="/gv/hoc-sinh" /><Empty>Không tìm thấy học sinh này.</Empty></>
  const tab = TABS.find((t) => t.value === params.get('tab'))?.value ?? 'lich'
  const Tab = { lich: ScheduleTab, 'hoc-tap': StudyTab, 'hoc-phi': RatesTab, 'ho-so': ProfileTab }[tab]!
  return (
    <>
      <div className="space-y-3">
        <BackBar title={s.name} to="/gv/hoc-sinh" />
        <div className="flex items-center justify-between gap-2"><p className="text-soft">{s.grade}, {s.subject}</p><Badge tone={s.active ? 'green' : 'gray'}>{s.active ? 'Đang học' : 'Ngừng học'}</Badge></div>
        <Segmented label="Mục quản lý" value={tab} options={TABS} onChange={(t) => setParams({ tab: t }, { replace: true })} />
      </div>
      <Tab key={s.id} s={s} />
    </>
  )
}
