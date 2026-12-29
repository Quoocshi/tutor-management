import { Link } from 'react-router-dom'
import { useTeacher } from '../../data/hooks'
import { dayItems, freeRanges, WORK_END, WORK_START } from '../../domain/schedule'
import { fmtRange, toMin } from '../../domain/time'
import { Badge, cx } from '../../ui/kit'
import { LessonBadge } from '../../ui/status'

const pct = (t: string) => ((toMin(t) - toMin(WORK_START)) / (toMin(WORK_END) - toMin(WORK_START))) * 100

/** Lịch một ngày: thanh giờ tổng quát và danh sách theo thứ tự thời gian, gồm cả giờ trống. */
export function DayAgenda({ date, highlight, onFree }: { date: string; highlight?: string; onFree?: () => void }) {
  const { db } = useTeacher()
  const items = dayItems(db, date).map((i) => {
    const lesson = db.lessons.find((l) => l.id === i.lessonId)
    return { ...i, lesson, off: lesson?.status === 'off', name: db.students.find((s) => s.id === i.studentId)?.name ?? '' }
  })
  const rows = [...items.map((i) => ({ start: i.start, item: i })), ...freeRanges(db, date).map((f) => ({ start: f.start, free: f }))]
    .sort((a, b) => (a.start < b.start ? -1 : 1))
  return (
    <div className="space-y-2">
      <div aria-hidden className="relative h-4 overflow-hidden rounded-md border border-emerald-600 bg-white">
        {items.filter((i) => !i.off).map((i) => (
          <span
            key={i.key} className={cx('absolute inset-y-0', i.type === 'held' ? 'bg-amber-400' : 'bg-brand')}
            style={{ left: `${pct(i.start)}%`, width: `${pct(i.end) - pct(i.start)}%` }}
          />
        ))}
      </div>
      <ul className="space-y-1.5">
        {rows.map((r) => {
          if ('free' in r) {
            const cls = 'flex min-h-11 w-full items-center justify-between gap-2 rounded-xl border border-dashed border-emerald-600 bg-white px-3 text-left text-emerald-900'
            return (
              <li key={`f${r.start}`}>
                {onFree
                  ? <button type="button" onClick={onFree} className={cls}><span>{fmtRange(r.free)}</span><b>Trống</b></button>
                  : <div className={cls}><span>{fmtRange(r.free)}</span><b>Trống</b></div>}
              </li>
            )
          }
          const i = r.item
          const held = i.type === 'held'
          return (
            <li key={i.key}>
              <Link
                to={held ? `/gv/yeu-cau/${i.requestId}` : `/gv/hoc-sinh/${i.studentId}`}
                className={cx(
                  'flex min-h-14 items-center justify-between gap-2 rounded-xl border-l-4 px-3 py-2',
                  held ? 'border-amber-500 bg-amber-50' : i.off ? 'border-stone-400 bg-stone-100' : 'border-brand bg-brand-tint',
                  highlight && i.requestId === highlight && 'ring-2 ring-amber-500',
                )}
              >
                <span className="min-w-0"><b className="block">{i.name}</b>{fmtRange(i)}{i.lesson?.kind === 'makeup' && ', học bù'}</span>
                {held ? <Badge tone="amber">Chờ xác nhận</Badge> : i.lesson ? <LessonBadge status={i.lesson.status} /> : <Badge tone="blue">Đã có lịch</Badge>}
              </Link>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
