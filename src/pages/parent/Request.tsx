import { useParams } from 'react-router-dom'
import { useParent } from '../../data/hooks'
import { BackBar, Empty } from '../../ui/kit'
import { RequestView } from '../shared/RequestView'

export default function Request() {
  const { id } = useParams()
  const v = useParent()
  // v.requests chỉ gồm yêu cầu của con mình, nên gõ mã của em khác cũng không ra.
  const r = v.requests.find((x) => x.id === id)
  if (!r) return <><BackBar title="Yêu cầu" to="/ph/lich" /><Empty>Không tìm thấy yêu cầu này.</Empty></>
  return (
    <RequestView
      key={r.id} r={r} role="parent" missed={v.lessons.find((l) => l.id === r.missedLessonId)} today={v.now.date} back="/ph/lich"
      avail={(c) => v.avail(c, { requestId: r.id, slotIds: r.oldSlots.map((o) => o.id) })}
    />
  )
}
