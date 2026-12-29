import { CircleCheck } from 'lucide-react'
import { useParent } from '../../data/hooks'
import { mutate } from '../../data/store'
import { toggleHomework } from '../../domain/actions'
import { fmtDate } from '../../domain/time'
import type { Homework, HomeworkType } from '../../domain/types'
import { useFeedback } from '../../ui/feedback'
import { Badge, Card, cx, Empty, Row, Section } from '../../ui/kit'

const GROUPS: { type: HomeworkType; title: string; empty: string }[] = [
  { type: 'homework', title: 'Bài tập về nhà', empty: 'Chưa có bài tập nào.' },
  { type: 'memorize', title: 'Phần học thuộc', empty: 'Chưa có phần học thuộc.' },
  { type: 'review', title: 'Phần ôn tập', empty: 'Chưa có phần ôn tập.' },
]

function Item({ h, today }: { h: Homework; today: string }) {
  const { report } = useFeedback()
  return (
    <Card className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <b className="min-w-0">{h.title}</b>
        {h.done ? <Badge tone="green">Đã xong</Badge> : h.due && h.due < today ? <Badge tone="red">Quá hạn</Badge> : <Badge tone="amber">Chưa xong</Badge>}
      </div>
      {h.detail && <p>{h.detail}</p>}
      {h.due && <p className="text-soft">Hạn: {fmtDate(h.due)}</p>}
      <label className={cx('flex min-h-12 items-center gap-3 rounded-xl border px-4 font-semibold', h.done ? 'border-emerald-300 bg-emerald-50' : 'border-stone-300')}>
        <input
          type="checkbox" className="size-6 accent-brand" checked={h.done}
          onChange={() => report(mutate((db, c) => toggleHomework(db, c, h.id)), h.done ? 'Đã chuyển về chưa xong.' : 'Đã đánh dấu hoàn thành.')}
        />
        Con đã hoàn thành
      </label>
    </Card>
  )
}

export default function Study() {
  const { student: s, homework, now } = useParent()
  return (
    <>
      <h1 className="text-2xl font-bold">Học tập</h1>
      <Card>
        <Row label="Môn">{s.subject}</Row>
        <Row label="Học kỳ">{s.semester}</Row>
        {s.program && <Row label="Chương trình">{s.program}</Row>}
        <div className="mt-2 rounded-xl bg-brand-tint px-4 py-3">
          <p className="text-soft">Bài đang học</p>
          <p className="text-lg font-bold">{s.currentLesson || 'Chưa cập nhật'}</p>
        </div>
      </Card>
      {GROUPS.map((g) => {
        const list = homework.filter((h) => h.type === g.type).sort((a, b) => Number(a.done) - Number(b.done))
        return (
          <Section key={g.type} title={g.title}>
            {list.length ? list.map((h) => <Item key={h.id} h={h} today={now.date} />) : <Empty>{g.empty}</Empty>}
          </Section>
        )
      })}
      <Section title="Bài đã học xong">
        {s.doneLessons.length ? (
          <Card>
            <ul className="space-y-3">
              {s.doneLessons.map((d) => <li key={d.id} className="flex gap-2"><CircleCheck className="shrink-0 text-emerald-700" />{d.title}</li>)}
            </ul>
          </Card>
        ) : <Empty>Chưa có bài nào hoàn thành.</Empty>}
      </Section>
    </>
  )
}
